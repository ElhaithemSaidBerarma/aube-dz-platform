import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { env } from '../core/config';
import { AuditService, type Actor } from '../core/audit.service';
import { Problem, problems } from '../core/errors';
import { logger } from '../core/logger';
import { PrismaService } from '../core/prisma.service';

/**
 * Two-level anonymization (ADM-18, technical/02 §2.3) through the SECURITY DEFINER function
 * privacy_redact (D-49), plus the external append-only ledger (D-59).
 */
@Injectable()
export class PrivacyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async hasSignedContract(submissionIds: string[]) {
    const n = await this.prisma.submissionDocument.count({ where: { submissionId: { in: submissionIds }, document: { documentTypeCode: 'SIGNED_CONTRACT' } } });
    return n > 0;
  }

  async anonymizeSubmission(id: string, b: { reason: string; confirmReference: string; legalRetentionOverride?: string }, actor: Actor) {
    const s = await this.prisma.submission.findUnique({ where: { id } });
    if (!s) throw problems.notFound();
    if (b.confirmReference.trim().toUpperCase() !== s.reference) throw problems.validation([{ key: 'confirmReference', message: 'mismatch' }]);
    if (s.anonymizedAt) return { alreadyAnonymized: true };
    if ((await this.hasSignedContract([id])) && !b.legalRetentionOverride) throw new Problem(409, 'LEGAL_RETENTION', 'signed contract present: override reason required');
    return this.run('SUBMISSION', id, 'ADMIN_REQUEST', actor, { legalRetentionOverride: !!b.legalRetentionOverride });
  }

  async anonymizePerson(personId: string, b: { reason: string; confirmName: string; legalRetentionOverride?: string }, actor: Actor) {
    const p = await this.prisma.person.findUnique({ where: { id: personId }, include: { submissions: { select: { id: true } } } });
    if (!p) throw problems.notFound();
    if (b.confirmName.trim() !== p.fullName.trim()) throw problems.validation([{ key: 'confirmName', message: 'mismatch' }]);
    if (p.anonymizedAt) return { alreadyAnonymized: true };
    if ((await this.hasSignedContract(p.submissions.map((s) => s.id))) && !b.legalRetentionOverride)
      throw new Problem(409, 'LEGAL_RETENTION', 'signed contract present: override reason required');
    return this.run('PERSON', personId, 'ADMIN_REQUEST', actor, { legalRetentionOverride: !!b.legalRetentionOverride });
  }

  /** Used by the admin endpoints and the retention job. */
  async run(scope: 'SUBMISSION' | 'PERSON', targetId: string, reasonCode: string, actor: Actor, extra: Record<string, unknown> = {}) {
    const requestId = randomUUID();
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT privacy_redact(${scope}, ${targetId}::uuid, ${requestId}::uuid, ${reasonCode}, ${actor.userId ?? null}::uuid)`;
      await this.audit.record(tx, actor, scope === 'SUBMISSION' ? 'submission.anonymized' : 'person.anonymized', scope.toLowerCase(), targetId, null, {
        requestId,
        reasonCode,
        ...extra,
      });
    });
    await this.flushLedger().catch((e) => logger.error({ err: e.message }, 'ledger write failed; job will retry'));
    return { requestId };
  }

  /** Append unwritten anonymization_log rows to the external JSON-lines ledger (no personal data). */
  async flushLedger() {
    const rows = await this.prisma.anonymizationLog.findMany({ where: { ledgerWrittenAt: null }, orderBy: { performedAt: 'asc' }, take: 500 });
    if (!rows.length) return 0;
    await mkdir(dirname(env.PRIVACY_LEDGER_PATH), { recursive: true });
    const lines = rows.map((r) => JSON.stringify({ request_id: r.requestId, scope: r.scope, target_id: r.targetId, reason_code: r.reasonCode, performed_at: r.performedAt.toISOString() })).join('\n') + '\n';
    await appendFile(env.PRIVACY_LEDGER_PATH, lines, { encoding: 'utf8', mode: 0o600 });
    await this.prisma.anonymizationLog.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { ledgerWrittenAt: new Date() } });
    return rows.length;
  }
}
