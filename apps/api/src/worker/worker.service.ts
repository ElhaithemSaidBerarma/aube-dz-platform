import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type PgBoss from 'pg-boss';
import { env } from '../core/config';
import { AuditService, SYSTEM_ACTOR } from '../core/audit.service';
import { logger, maskEmail } from '../core/logger';
import { PrismaService } from '../core/prisma.service';
import { AntivirusService } from '../infrastructure/antivirus.service';
import { BACKOFF_MINUTES, JobsService, QUEUES } from '../infrastructure/jobs.service';
import { MailService } from '../infrastructure/mail.service';
import { StorageService } from '../infrastructure/storage.service';
import { ReleaseService } from '../cms/release.service';
import { PrivacyService } from '../privacy/privacy.service';

type Job<T> = PgBoss.Job<T>;

@Injectable()
export class WorkerService implements OnApplicationBootstrap {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly av: AntivirusService,
    private readonly storage: StorageService,
    private readonly mail: MailService,
    private readonly releases: ReleaseService,
    private readonly privacy: PrivacyService,
    private readonly audit: AuditService,
  ) {}

  async onApplicationBootstrap() {
    const b = this.jobs.boss;
    const one = <T>(fn: (data: T) => Promise<void>) => async (jobs: Job<T>[]) => {
      for (const j of jobs) await fn(j.data);
    };
    await b.work(QUEUES.scan, { batchSize: 1 }, one(this.scan.bind(this)));
    await b.work(QUEUES.email, { batchSize: 1 }, one(this.email.bind(this)));
    await b.work(QUEUES.release, { batchSize: 1 }, one(async (d: { releaseId: string; pageVersionId: string | null }) => this.releases.build(d.releaseId, d.pageVersionId)));
    await b.work(QUEUES.reconcile, { batchSize: 1 }, one(async () => void (await this.releases.reconcile(SYSTEM_ACTOR))));
    await b.work(QUEUES.cleanup, { batchSize: 1 }, one(this.cleanup.bind(this)));
    await b.work(QUEUES.retention, { batchSize: 1 }, one(this.retention.bind(this)));
    await b.work(QUEUES.auditCheckpoint, { batchSize: 1 }, one(this.auditCheckpoint.bind(this)));
    await b.work(QUEUES.kcEvents, { batchSize: 1 }, one(this.keycloakEvents.bind(this)));
    await b.work(QUEUES.ledger, { batchSize: 1 }, one(async () => void (await this.privacy.flushLedger())));

    const tz = { tz: 'Africa/Algiers' };
    await b.schedule(QUEUES.reconcile, '*/5 * * * *', {}, tz);
    await b.schedule(QUEUES.kcEvents, '*/5 * * * *', {}, tz);
    await b.schedule(QUEUES.ledger, '*/15 * * * *', {}, tz);
    await b.schedule(QUEUES.cleanup, '30 3 * * *', {}, tz);
    await b.schedule(QUEUES.retention, '0 4 * * *', {}, tz);
    await b.schedule(QUEUES.auditCheckpoint, '15 1 * * *', {}, tz);

    // reconcile at worker start, and build the first release if none exists yet
    await this.releases.reconcile(SYSTEM_ACTOR).catch((e) => logger.error({ err: e.message }, 'reconcile failed'));
    const any = await this.prisma.siteRelease.count({ where: { status: { in: ['ACTIVE', 'BUILDING'] } } });
    if (!any) await this.releases.requestSiteRelease('initial', null);
    // requeue scans stuck in PENDING_SCAN with no job (e.g. enqueue failure)
    const stuck = await this.prisma.documentVersion.findMany({ where: { scanStatus: 'PENDING_SCAN', scanAttempts: 0, createdAt: { lt: new Date(Date.now() - 10 * 60_000) } }, select: { id: true }, take: 100 });
    for (const s of stuck) await this.jobs.send(QUEUES.scan, { documentVersionId: s.id }, { singletonKey: s.id });
    logger.info('worker handlers registered');
  }

  // ------------------------------------------------------------------ virus scan
  private async scan(d: { documentVersionId: string }) {
    const v = await this.prisma.documentVersion.findUnique({ where: { id: d.documentVersionId } });
    if (!v || v.scanStatus === 'CLEAN' || v.scanStatus === 'INFECTED' || v.objectDeletedAt) return;
    try {
      const buf = await this.storage.getBuffer(this.storage.privateBucket, v.storageKey);
      const r = await this.av.scan(buf);
      if (r.clean) {
        await this.prisma.$transaction(async (tx) => {
          await tx.documentVersion.update({ where: { id: v.id }, data: { scanStatus: 'CLEAN', scannedAt: new Date(), scanAttempts: { increment: 1 }, scanLastError: null } });
          await this.audit.record(tx, SYSTEM_ACTOR, 'document.scan_clean', 'document', v.documentId, null, { versionId: v.id });
        });
      } else {
        await this.storage.delete(this.storage.privateBucket, v.storageKey).catch(() => undefined);
        await this.prisma.$transaction(async (tx) => {
          await tx.documentVersion.update({
            where: { id: v.id },
            data: { scanStatus: 'INFECTED', scanThreat: r.threat.slice(0, 200), scannedAt: new Date(), scanAttempts: { increment: 1 }, objectDeletedAt: new Date() },
          });
          await this.audit.record(tx, SYSTEM_ACTOR, 'document.scan_infected', 'document', v.documentId, null, { versionId: v.id, threat: r.threat.slice(0, 200) });
        });
      }
    } catch (e) {
      const attempts = v.scanAttempts + 1;
      const msg = (e as Error).message.slice(0, 300);
      if (attempts >= BACKOFF_MINUTES.length) {
        await this.prisma.$transaction(async (tx) => {
          await tx.documentVersion.update({ where: { id: v.id }, data: { scanStatus: 'SCAN_ERROR', scanAttempts: attempts, scanLastError: msg } });
          await this.audit.record(tx, SYSTEM_ACTOR, 'document.scan_error', 'document', v.documentId, null, { versionId: v.id, attempts });
        });
        await this.alertOperator('Scan failed', `Document version ${v.id}: ${attempts} scan attempts failed (${msg}).`);
      } else {
        await this.prisma.documentVersion.update({ where: { id: v.id }, data: { scanAttempts: attempts, scanLastError: msg } });
        await this.jobs.sendAfter(QUEUES.scan, { documentVersionId: v.id }, BACKOFF_MINUTES[attempts - 1]);
      }
    }
  }

  // ------------------------------------------------------------------ email outbox
  private async email(d: { outboxId: string }) {
    const o = await this.prisma.emailOutbox.findUnique({ where: { id: d.outboxId }, include: { submission: { include: { category: true, person: true } } } });
    if (!o || o.status === 'SENT' || !o.toAddress || !this.mail.enabled) return;
    try {
      const s = o.submission!;
      const cat = { ar: s.category.nameAr, fr: s.category.nameFr };
      const m =
        o.template === 'SUBMISSION_RECEIVED'
          ? this.mail.submissionReceived(o.language as 'AR' | 'FR', s.person.fullName, s.reference, cat)
          : this.mail.adminNewSubmission(s.reference, cat, `${env.ADMIN_SITE_URL}/admin/submissions/${s.id}`);
      await this.mail.send(o.toAddress, m.subject, m.html, m.text);
      await this.prisma.emailOutbox.update({ where: { id: o.id }, data: { status: 'SENT', sentAt: new Date(), attempts: { increment: 1 }, lastError: null } });
    } catch (e) {
      const attempts = o.attempts + 1;
      const msg = (e as Error).message.slice(0, 300);
      const final = attempts >= BACKOFF_MINUTES.length;
      await this.prisma.emailOutbox.update({ where: { id: o.id }, data: { attempts, lastError: msg, status: final ? 'FAILED' : 'PENDING' } });
      logger.warn({ outbox: o.id, to: maskEmail(o.toAddress), attempts }, 'email failed');
      if (!final) await this.jobs.sendAfter(QUEUES.email, { outboxId: o.id }, BACKOFF_MINUTES[attempts - 1]);
    }
  }

  // ------------------------------------------------------------------ cleanup (orphans, delayed object deletion)
  private async cleanup() {
    const expired = await this.prisma.uploadToken.findMany({ where: { consumedAt: null, expiresAt: { lt: new Date() } }, take: 500 });
    for (const t of expired) {
      await this.storage.delete(this.storage.privateBucket, t.storageKey).catch(() => undefined);
      await this.prisma.uploadToken.delete({ where: { id: t.id } }).catch(() => undefined);
    }
    await this.prisma.idempotencyRecord.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    // objects of anonymized submissions: deleted 35 days later so nightly backups stay consistent (§2.2.4)
    const cutoff = new Date(Date.now() - 35 * 86400_000);
    const due = await this.prisma.documentVersion.findMany({
      where: { objectDeletedAt: null, document: { submissions: { some: { submission: { anonymizedAt: { lt: cutoff } } } } } },
      take: 500,
    });
    for (const v of due) {
      await this.storage.delete(this.storage.privateBucket, v.storageKey).catch(() => undefined);
      await this.prisma.documentVersion.update({ where: { id: v.id }, data: { objectDeletedAt: new Date() } });
    }
    if (expired.length || due.length) logger.info({ orphans: expired.length, objects: due.length }, 'cleanup done');
  }

  // ------------------------------------------------------------------ retention (NFR-P3, D-51)
  private async retention() {
    const day = 86400_000;
    const rules: Array<{ status: string[]; olderThan: Date; spamOnly?: boolean; notSpam?: boolean }> = [
      { status: ['REJECTED'], olderThan: new Date(Date.now() - 30 * day), spamOnly: true },
      { status: ['REJECTED', 'WITHDRAWN'], olderThan: new Date(Date.now() - 730 * day), notSpam: true },
      { status: ['COMPLETED'], olderThan: new Date(Date.now() - 5 * 365 * day) },
    ];
    let done = 0;
    const skipped: string[] = [];
    for (const r of rules) {
      const subs = await this.prisma.submission.findMany({
        where: { status: { in: r.status }, anonymizedAt: null, closedAt: { lt: r.olderThan } },
        include: { statusHistory: { orderBy: { createdAt: 'desc' }, take: 1 }, documents: { include: { document: true } } },
        take: 200,
      });
      for (const s of subs) {
        const isSpam = s.statusHistory[0]?.reasonCode === 'SPAM';
        if (r.spamOnly && !isSpam) continue;
        if (r.notSpam && isSpam) continue;
        if (s.documents.some((d) => d.document.documentTypeCode === 'SIGNED_CONTRACT')) {
          skipped.push(s.reference);
          continue;
        }
        await this.privacy.run('SUBMISSION', s.id, isSpam ? 'RETENTION_SPAM' : 'RETENTION', SYSTEM_ACTOR);
        done++;
      }
    }
    if (done || skipped.length) logger.info({ anonymized: done, skippedLegal: skipped.length }, 'retention run');
    if (skipped.length) await this.alertOperator('Retention: legal exceptions', `Skipped (signed contract): ${skipped.join(', ')}`);
  }

  // ------------------------------------------------------------------ audit integrity checkpoint (ADR-015)
  private async auditCheckpoint() {
    const end = new Date();
    end.setUTCHours(0, 0, 0, 0);
    const start = new Date(end.getTime() - 86400_000);
    const rows = await this.prisma.auditEvent.findMany({ where: { occurredAt: { gte: start, lt: end } }, orderBy: { id: 'asc' } });
    const h = createHash('sha256');
    for (const r of rows) h.update(JSON.stringify([r.id.toString(), r.occurredAt.toISOString(), r.actorType, r.actorUserId, r.action, r.entityType, r.entityId, r.before, r.after]) + '\n');
    const checkpoint = { day: start.toISOString().slice(0, 10), count: rows.length, sha256: h.digest('hex') };
    const dir = join(env.PUBLIC_SITE_DIR, '..', 'audit-checkpoints');
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${checkpoint.day}.json`), JSON.stringify(checkpoint));
    await this.prisma.$transaction((tx) => this.audit.record(tx, SYSTEM_ACTOR, 'audit.checkpoint', null, null, null, checkpoint));
    await this.alertOperator(`Audit checkpoint ${checkpoint.day}`, JSON.stringify(checkpoint), env.ADMIN_NOTIFICATION_EMAIL);
  }

  // ------------------------------------------------------------------ Keycloak login events → audit (technical/01 §1.7)
  private async keycloakEvents() {
    if (!env.KEYCLOAK_AUDIT_CLIENT_SECRET) return;
    const sync = await this.prisma.idpEventSync.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    const base = (env.KEYCLOAK_INTERNAL_URL ?? env.KEYCLOAK_ISSUER_URL).replace(/\/realms\/([^/]+)$/, '');
    const realm = env.KEYCLOAK_ISSUER_URL.split('/realms/')[1];
    try {
      const tok = await fetch(`${base}/realms/${realm}/protocol/openid-connect/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.KEYCLOAK_AUDIT_CLIENT_ID, client_secret: env.KEYCLOAK_AUDIT_CLIENT_SECRET }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!tok.ok) throw new Error(`token ${tok.status}`);
      const { access_token } = (await tok.json()) as { access_token: string };
      const from = Number(sync.lastEventTime) - 60_000; // 1-minute overlap
      const dateFrom = new Date(Math.max(from, Date.now() - 90 * 86400_000)).toISOString().slice(0, 10);
      const types = ['LOGIN', 'LOGIN_ERROR', 'LOGOUT', 'CODE_TO_TOKEN_ERROR', 'UPDATE_TOTP', 'REMOVE_TOTP'];
      const url = `${base}/admin/realms/${realm}/events?dateFrom=${dateFrom}&max=1000&${types.map((t) => `type=${t}`).join('&')}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`events ${res.status}`);
      const events = (await res.json()) as Array<{ id?: string; time: number; type: string; userId?: string; ipAddress?: string; details?: Record<string, string> }>;
      let max = Number(sync.lastEventTime);
      const users = new Map((await this.prisma.user.findMany({ select: { id: true, idpSubject: true } })).map((u) => [u.idpSubject, u.id] as const));
      for (const ev of events.filter((e) => e.time >= from)) {
        const extId = ev.id ?? createHash('sha256').update(`${ev.time}|${ev.type}|${ev.userId}|${ev.ipAddress}`).digest('hex');
        const userId = ev.userId ? users.get(ev.userId) ?? null : null;
        try {
          await this.prisma.auditEvent.create({
            data: {
              actorType: userId ? 'USER' : 'PUBLIC',
              actorUserId: userId,
              action: `auth.${ev.type.toLowerCase()}`,
              entityType: 'user',
              entityId: userId,
              after: { username: userId ? undefined : ev.details?.username ? ev.details.username.slice(0, 1) + '***' : undefined, error: (ev as { error?: string }).error },
              externalEventId: extId,
            },
          });
        } catch {
          /* duplicate (external_event_id UNIQUE) */
        }
        if (ev.type === 'LOGIN' && userId) await this.prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date(ev.time) } });
        max = Math.max(max, ev.time);
      }
      // disabled Keycloak users → DISABLED (D-46)
      const kcUsers = await fetch(`${base}/admin/realms/${realm}/users?max=200&briefRepresentation=true`, { headers: { Authorization: `Bearer ${access_token}` } });
      if (kcUsers.ok) {
        const list = (await kcUsers.json()) as Array<{ id: string; enabled: boolean }>;
        for (const u of list) {
          const local = users.get(u.id);
          if (local) await this.prisma.user.update({ where: { id: local }, data: { status: u.enabled ? 'ACTIVE' : 'DISABLED' } });
        }
      }
      await this.prisma.idpEventSync.update({ where: { id: 1 }, data: { lastEventTime: BigInt(max), lastRunAt: new Date(), lastStatus: 'OK', failingSince: null } });
    } catch (e) {
      const failingSince = sync.failingSince ?? new Date();
      await this.prisma.idpEventSync.update({ where: { id: 1 }, data: { lastRunAt: new Date(), lastStatus: `ERROR ${(e as Error).message}`.slice(0, 200), failingSince } });
      if (Date.now() - failingSince.getTime() > 3600_000) await this.alertOperator('Keycloak event sync failing', (e as Error).message);
      throw e;
    }
  }

  private async alertOperator(subject: string, text: string, to = env.OPERATOR_ALERT_EMAIL) {
    logger.warn({ subject }, 'operator alert');
    if (!this.mail.enabled || !to) return;
    await this.mail.send(to, `[AUBE DZ] ${subject}`, `<pre>${text.replace(/</g, '&lt;')}</pre>`, text).catch(() => undefined);
  }
}
