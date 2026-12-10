import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { canonicalJson, uploadSlots, validateAnswers, type Answers, type FormDefinition } from '@aube/forms';
import { env, FLAGS, isFlagOn } from '../core/config';
import { AuditService, type Actor } from '../core/audit.service';
import { Problem, parse, problems } from '../core/errors';
import { logger } from '../core/logger';
import { PrismaService, type Tx } from '../core/prisma.service';
import { rateLimit } from '../core/rate-limit';
import { newReference, normalizeEmail, normalizeName, sha256, todayAlgiers } from '../core/util';
import { JobsService, QUEUES } from '../infrastructure/jobs.service';
import { ReferenceService } from '../reference/reference.service';
import { AntiSpamService } from '../public/antispam.service';

const UUID = z.string().uuid();
export const submissionBodySchema = z
  .object({
    categoryCode: z.string().max(40),
    formVersionId: z.string().uuid(),
    language: z.enum(['AR', 'FR']),
    answers: z.record(z.string().max(60), z.any()),
    uploadTokens: z.array(z.object({ token: z.string().min(20).max(100), slotKey: z.string().max(60) }).strict()).max(5),
    privacyNoticeVersionId: z.string().uuid(),
    antiSpam: z.object({ altcha: z.string().max(4000), hp: z.string().max(200), elapsedSeconds: z.number() }).strict(),
  })
  .strict();
type Body = z.infer<typeof submissionBodySchema>;

const OUTDATED_GRACE_MS = 24 * 3600_000;

/** Typed reporting columns for built-in categories (technical/02 §2.1). */
const MULTI_CHOICE_KEYS = ['specializations', 'languages', 'engagement_type', 'support_needed', 'formats'];

@Injectable()
export class PublicSubmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly refs: ReferenceService,
    private readonly antispam: AntiSpamService,
    private readonly jobs: JobsService,
  ) {}

  async submit(idemKey: string | undefined, raw: unknown, actor: Actor): Promise<{ status: 200 | 201; reference: string }> {
    const key = UUID.safeParse(idemKey);
    if (!key.success) throw problems.validation([{ key: 'Idempotency-Key', message: 'required' }]);
    const body = parse(submissionBodySchema, raw);
    const { antiSpam, ...rest } = body;
    const payloadHash = sha256(canonicalJson(rest));

    // Existing record? (§3.6)
    const replay = await this.checkIdempotency(key.data, payloadHash);
    if (replay) return replay;

    rateLimit(`submit:${actor.ipHash}`, env.RATE_LIMIT_SUBMISSIONS_PER_HOUR, 3600_000);
    await this.antispam.check(antiSpam);

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await this.create(key.data, payloadHash, body, actor);
        return { status: 201, reference: res };
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
          const target = String((e.meta as { target?: unknown })?.target ?? '');
          if (target.includes('key') || target.includes('idempotency')) {
            const again = await this.checkIdempotency(key.data, payloadHash, true);
            if (again) return again;
          }
          if (target.includes('reference')) continue; // reference collision: retry with a new one
        }
        throw e;
      }
    }
    throw new Problem(500, 'INTERNAL_ERROR');
  }

  private async checkIdempotency(key: string, hash: string, wait = false): Promise<{ status: 200; reference: string } | null> {
    const deadline = Date.now() + (wait ? 2000 : 0);
    for (;;) {
      const rec = await this.prisma.idempotencyRecord.findUnique({ where: { key } });
      if (!rec) return null;
      if (rec.expiresAt < new Date()) {
        await this.prisma.idempotencyRecord.delete({ where: { key } }).catch(() => undefined);
        return null;
      }
      if (rec.payloadSha256 !== hash) throw problems.unprocessable('IDEMPOTENCY_KEY_REUSED');
      if (rec.status === 'COMPLETED' && rec.responseReference) return { status: 200, reference: rec.responseReference };
      if (Date.now() >= deadline) throw new Problem(409, 'IDEMPOTENCY_IN_PROGRESS', undefined, undefined, { 'Retry-After': '2' });
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  private async create(idemKey: string, payloadHash: string, body: Body, actor: Actor): Promise<string> {
    const category = await this.prisma.category.findUnique({ where: { code: body.categoryCode }, include: { form: true } });
    const form = category?.form;
    if (!category || !form || form.status !== 'PUBLISHED' || !isFlagOn(category.publicationFlag)) throw problems.notFound('FORM_NOT_AVAILABLE');
    const version = await this.prisma.formVersion.findUnique({ where: { id: body.formVersionId } });
    if (!version || version.formId !== form.id) throw problems.validation([{ key: 'formVersionId', message: 'invalid' }]);
    if (version.id !== form.publishedVersionId) {
      if (!version.supersededAt || Date.now() - version.supersededAt.getTime() > OUTDATED_GRACE_MS) throw new Problem(400, 'FORM_VERSION_OUTDATED');
    }
    const notice = await this.prisma.privacyNoticeVersion.findFirst({ orderBy: { version: 'desc' } });
    if (!notice || notice.id !== body.privacyNoticeVersionId) throw problems.validation([{ key: 'privacyNoticeVersionId', message: 'outdated' }]);

    const def = version.definition as unknown as FormDefinition;
    const result = validateAnswers(def, body.answers as Answers, await this.refs.sets(), FLAGS, { today: todayAlgiers() });
    if (!result.ok) throw problems.validation(result.errors);
    const a = result.data;

    // Upload tokens (session + category + version + slot, D-47/D-62)
    const sessionHash = sha256(idemKey.toLowerCase());
    const slots = new Map(uploadSlots(def, a).map((s) => [s.key, s] as const));
    const perSlot = new Map<string, number>();
    const tokens: Array<{ row: NonNullable<Awaited<ReturnType<PrismaService['uploadToken']['findUnique']>>>; documentType: string }> = [];
    for (const t of body.uploadTokens) {
      const row = await this.prisma.uploadToken.findUnique({ where: { tokenHash: sha256(t.token) } });
      const slot = slots.get(t.slotKey);
      const invalid =
        !row ||
        !slot ||
        row.formSessionHash !== sessionHash ||
        row.categoryId !== category.id ||
        row.formVersionId !== version.id ||
        row.uploadSlotKey !== t.slotKey ||
        row.consumedAt !== null ||
        row.expiresAt < new Date();
      if (invalid) throw new Problem(400, 'UPLOAD_TOKEN_INVALID');
      const n = (perSlot.get(t.slotKey) ?? 0) + 1;
      if (n > (slot!.maxFiles ?? 1)) throw new Problem(400, 'UPLOAD_TOKEN_INVALID', 'too many files for slot');
      perSlot.set(t.slotKey, n);
      tokens.push({ row: row!, documentType: slot!.documentType ?? 'OTHER' });
    }
    if (new Set(body.uploadTokens.map((t) => t.token)).size !== body.uploadTokens.length) throw new Problem(400, 'UPLOAD_TOKEN_INVALID');

    const reference = newReference();
    const now = new Date();
    const createdDocs: string[] = [];
    let submissionId = '';

    await this.prisma.$transaction(
      async (tx) => {
        await tx.idempotencyRecord.create({
          data: { key: idemKey, payloadSha256: payloadHash, status: 'IN_PROGRESS', expiresAt: new Date(Date.now() + 7 * 86400_000) },
        });
        const country = String(a.country_of_residence);
        const wilayaId = country === 'DZ' && a.wilaya_id ? Number(a.wilaya_id) : null;
        const phone = String(a.phone);
        const whatsapp = a.whatsapp_same_as_phone === false ? String(a.whatsapp_phone) : phone;
        const person = await tx.person.create({
          data: {
            fullName: String(a.full_name),
            emailNormalized: normalizeEmail(String(a.email)),
            phoneE164: phone,
            whatsappE164: whatsapp,
            countryCode: country,
            wilayaId,
            city: String(a.city),
            preferredLanguage: String(a.preferred_language),
            preferredChannel: String(a.preferred_channel),
          },
        });
        let organizationId: string | null = null;
        if (a.applicant_type === 'ORGANIZATION') {
          const org = await tx.organization.create({
            data: {
              legalName: String(a.organization_name),
              legalNameNormalized: normalizeName(String(a.organization_name)),
              legalForm: (a.organization_legal_form as string) ?? null,
              countryCode: country,
              wilayaId,
            },
          });
          organizationId = org.id;
          await tx.organizationMember.create({ data: { organizationId: org.id, personId: person.id, roleInOrganization: (a.role_in_organization as string) ?? null } });
        }
        const searchText = [reference, a.full_name, a.email, phone, a.organization_name, a.project_name].filter(Boolean).join(' ').toLowerCase();
        const sub = await tx.submission.create({
          data: {
            reference,
            categoryId: category.id,
            formVersionId: version.id,
            personId: person.id,
            organizationId,
            applicantType: String(a.applicant_type),
            status: 'NEW',
            language: body.language,
            howDidYouHear: (a.how_did_you_hear as string) ?? null,
            privacyNoticeVersionId: notice.id,
            privacyAckAt: now,
            accuracyDeclaredAt: now,
            submittedIpHash: actor.ipHash ?? null,
            searchText,
          },
        });
        submissionId = sub.id;
        await this.writeDetails(tx, category.code, sub.id, a, def);

        const nonCore: Answers = {};
        for (const f of def.fields) if (f.role !== 'core' && a[f.key] !== undefined) nonCore[f.key] = a[f.key];
        await tx.submissionCustomAnswers.create({ data: { submissionId: sub.id, formVersionId: version.id, answers: nonCore as Prisma.InputJsonValue } });

        for (const t of tokens) {
          const consumed = await tx.uploadToken.updateMany({ where: { id: t.row.id, consumedAt: null }, data: { consumedAt: now, consumedBySubmissionId: sub.id } });
          if (consumed.count !== 1) throw new Problem(400, 'UPLOAD_TOKEN_INVALID');
          const doc = await tx.document.create({ data: { documentTypeCode: t.documentType } });
          const v = await tx.documentVersion.create({
            data: {
              documentId: doc.id,
              versionNo: 1,
              storageKey: t.row.storageKey,
              originalFilename: t.row.originalFilename,
              mimeDetected: t.row.mimeDetected,
              sizeBytes: t.row.sizeBytes,
              sha256: t.row.sha256,
              source: 'APPLICANT_UPLOAD',
              uploadSlotKey: t.row.uploadSlotKey,
            },
          });
          await tx.document.update({ where: { id: doc.id }, data: { currentVersionId: v.id } });
          await tx.submissionDocument.create({ data: { submissionId: sub.id, documentId: doc.id } });
          createdDocs.push(v.id);
        }

        await tx.submissionStatusHistory.create({ data: { submissionId: sub.id, fromStatus: null, toStatus: 'NEW' } });
        await this.audit.record(tx, { ...actor, type: 'PUBLIC' }, 'submission.created', 'submission', sub.id, null, {
          category: category.code,
          formVersionId: version.id,
          documents: createdDocs.length,
        });
        if (env.SMTP_ENABLED) {
          await tx.emailOutbox.create({ data: { submissionId: sub.id, template: 'SUBMISSION_RECEIVED', language: String(a.preferred_language), toAddress: String(a.email) } });
          if (env.ADMIN_NOTIFICATION_EMAIL)
            await tx.emailOutbox.create({ data: { submissionId: sub.id, template: 'ADMIN_NEW_SUBMISSION', language: 'FR', toAddress: env.ADMIN_NOTIFICATION_EMAIL } });
        }
        await tx.idempotencyRecord.update({ where: { key: idemKey }, data: { status: 'COMPLETED', submissionId: sub.id, responseReference: reference } });
      },
      { timeout: 20_000 },
    );

    // Background jobs after commit (scan each file; emails)
    for (const id of createdDocs) await this.jobs.send(QUEUES.scan, { documentVersionId: id }).catch((e) => logger.error({ err: e.message }, 'enqueue scan failed'));
    if (env.SMTP_ENABLED) {
      const outbox = await this.prisma.emailOutbox.findMany({ where: { submissionId, status: 'PENDING' } });
      for (const o of outbox) await this.jobs.send(QUEUES.email, { outboxId: o.id }).catch(() => undefined);
    }
    return reference;
  }

  private async writeDetails(tx: Tx, code: string, submissionId: string, a: Answers, def: FormDefinition) {
    const s = (k: string) => (a[k] === undefined || a[k] === null ? null : String(a[k]));
    switch (code) {
      case 'SERVICE_REQUEST':
        await tx.serviceRequestDetails.create({ data: { submissionId, companyStatus: s('company_status')!, desiredTimeline: s('desired_timeline')! } });
        break;
      case 'PROJECT_HOLDER':
        await tx.projectHolderDetails.create({
          data: {
            submissionId,
            projectName: s('project_name'),
            sectorCode: s('project_sector_id')!,
            projectStage: s('project_stage')!,
            estimatedBudgetRange: s('estimated_budget_range')!,
            selfFundingRange: s('self_funding_range')!,
          },
        });
        break;
      case 'EXPERT':
        await tx.expertDetails.create({ data: { submissionId, yearsExperience: Number(a.years_experience) } });
        break;
      case 'TRAINER':
        await tx.trainerDetails.create({ data: { submissionId, trainingTopics: s('training_topics') } });
        break;
      case 'INVESTOR':
        await tx.investorDetails.create({ data: { submissionId, investorProfile: s('investor_profile')!, capacityRange: s('capacity_range')!, involvement: s('involvement')! } });
        break;
    }
    // Reporting junctions (any category whose form uses these field types/keys)
    for (const f of def.fields) {
      const v = a[f.key];
      if (v === undefined || v === null) continue;
      if (f.type === 'service_multi' && Array.isArray(v))
        await tx.submissionService.createMany({ data: v.map((serviceCode) => ({ submissionId, serviceCode })), skipDuplicates: true });
      else if (f.type === 'sector_multi' && f.role === 'reporting' && Array.isArray(v))
        await tx.submissionSector.createMany({ data: v.map((sectorCode) => ({ submissionId, sectorCode })), skipDuplicates: true });
      else if (f.type === 'multi_choice' && f.role === 'reporting' && MULTI_CHOICE_KEYS.includes(f.key) && Array.isArray(v))
        await tx.submissionMultiChoice.createMany({ data: v.map((c) => ({ submissionId, fieldKey: f.key, code: c })), skipDuplicates: true });
    }
  }
}
