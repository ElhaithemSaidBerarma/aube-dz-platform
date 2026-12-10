import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CLOSED_STATUSES,
  TRANSITIONS,
  checkTransition,
  isClosedStatus,
  type SubmissionListQuery,
  type SubmissionStatus,
  type TransitionBody,
} from '@aube/shared';
import type { FormDefinition } from '@aube/forms';
import { isFlagOn } from '../core/config';
import { AuditService, type Actor } from '../core/audit.service';
import { Problem, problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import { dateOnly, normalizeEmail, todayAlgiers } from '../core/util';

const SORTS: Record<string, Prisma.SubmissionOrderByWithRelationInput> = {
  submittedAt: { submittedAt: 'asc' },
  '-submittedAt': { submittedAt: 'desc' },
  status: { status: 'asc' },
  reference: { reference: 'asc' },
  followUpAt: { followUpAt: 'asc' },
};

@Injectable()
export class AdminSubmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  buildWhere(q: Partial<SubmissionListQuery>): Prisma.SubmissionWhereInput {
    const where: Prisma.SubmissionWhereInput = {};
    const and: Prisma.SubmissionWhereInput[] = [];
    if (q.status) where.status = q.status;
    else if (q.includeClosed !== 'true') where.status = { notIn: [...CLOSED_STATUSES] };
    if (q.followUpDue === 'true') where.followUpAt = { lte: new Date(`${todayAlgiers()}T00:00:00.000Z`) };
    if (q.categoryId) where.categoryId = q.categoryId;
    if (q.assignedAdminId) where.assignedAdminId = q.assignedAdminId;
    if (q.country) and.push({ person: { countryCode: q.country } });
    if (q.wilaya) and.push({ person: { wilayaId: q.wilaya } });
    if (q.service) and.push({ services: { some: { serviceCode: q.service } } });
    if (q.sector) and.push({ OR: [{ sectors: { some: { sectorCode: q.sector } } }, { projectHolder: { sectorCode: q.sector } }] });
    if (q.from || q.to) {
      where.submittedAt = {};
      if (q.from) where.submittedAt.gte = new Date(`${q.from}T00:00:00+01:00`);
      if (q.to) where.submittedAt.lt = new Date(new Date(`${q.to}T00:00:00+01:00`).getTime() + 86400_000);
    }
    if (q.q) {
      const term = q.q.toLowerCase().trim();
      and.push({ OR: [{ reference: { contains: term.toUpperCase() } }, { searchText: { contains: term } }] });
    }
    if (and.length) where.AND = and;
    return where;
  }

  async list(q: SubmissionListQuery) {
    const where = this.buildWhere(q);
    const [total, rows] = await Promise.all([
      this.prisma.submission.count({ where }),
      this.prisma.submission.findMany({
        where,
        orderBy: SORTS[q.sort] ?? SORTS['-submittedAt'],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          category: { select: { code: true, nameAr: true, nameFr: true } },
          person: { select: { fullName: true, countryCode: true, wilaya: { select: { nameAr: true, nameFr: true } }, city: true } },
          organization: { select: { legalName: true } },
          assignedAdmin: { select: { id: true, displayName: true } },
          documents: { select: { documentId: true } },
        },
      }),
    ]);
    return {
      items: rows.map((s) => ({
        id: s.id,
        reference: s.reference,
        status: s.status,
        category: s.category,
        fullName: s.person.fullName,
        organizationName: s.organization?.legalName ?? null,
        country: s.person.countryCode,
        wilaya: s.person.wilaya,
        city: s.person.city,
        assignedAdmin: s.assignedAdmin,
        followUpAt: s.followUpAt,
        submittedAt: s.submittedAt,
        documents: s.documents.length,
        anonymized: !!s.anonymizedAt,
      })),
      page: q.page,
      pageSize: q.pageSize,
      total,
    };
  }

  async get(id: string) {
    const s = await this.prisma.submission.findUnique({
      where: { id },
      include: {
        category: true,
        formVersion: { select: { id: true, versionNo: true, definition: true, publishedAt: true } },
        person: { include: { country: true, wilaya: true } },
        organization: true,
        assignedAdmin: { select: { id: true, displayName: true } },
        serviceRequest: true,
        projectHolder: { include: { sector: true } },
        expert: true,
        trainer: true,
        investor: true,
        services: { include: { service: true } },
        sectors: { include: { sector: true } },
        multiChoices: true,
        customAnswers: true,
        documents: {
          include: {
            document: {
              include: { documentType: true, versions: { orderBy: { versionNo: 'desc' } } },
            },
          },
        },
        emails: { select: { id: true, template: true, status: true, attempts: true, lastError: true, createdAt: true, sentAt: true } },
      },
    });
    if (!s) throw problems.notFound();
    const uploaders = await this.prisma.user.findMany({ select: { id: true, displayName: true } });
    const nameOf = new Map(uploaders.map((u) => [u.id, u.displayName] as const));
    const role = s.organizationId
      ? await this.prisma.organizationMember.findUnique({ where: { organizationId_personId: { organizationId: s.organizationId, personId: s.personId } } })
      : null;
    return {
      id: s.id,
      reference: s.reference,
      status: s.status,
      rowVersion: s.rowVersion,
      applicantType: s.applicantType,
      language: s.language,
      source: s.source,
      submittedAt: s.submittedAt,
      closedAt: s.closedAt,
      anonymizedAt: s.anonymizedAt,
      followUpAt: s.followUpAt,
      howDidYouHear: s.howDidYouHear,
      assignedAdmin: s.assignedAdmin,
      category: {
        id: s.category.id,
        code: s.category.code,
        nameAr: s.category.nameAr,
        nameFr: s.category.nameFr,
        interviewRequired: s.category.interviewRequired,
        hidden: !isFlagOn(s.category.publicationFlag),
      },
      formVersion: { id: s.formVersion.id, versionNo: s.formVersion.versionNo, publishedAt: s.formVersion.publishedAt, definition: s.formVersion.definition as unknown as FormDefinition },
      person: {
        id: s.person.id,
        fullName: s.person.fullName,
        email: s.person.emailNormalized,
        phone: s.person.phoneE164,
        whatsapp: s.person.whatsappE164,
        country: { code: s.person.countryCode, nameAr: s.person.country.nameAr, nameFr: s.person.country.nameFr },
        wilaya: s.person.wilaya ? { id: s.person.wilaya.id, nameAr: s.person.wilaya.nameAr, nameFr: s.person.wilaya.nameFr } : null,
        city: s.person.city,
        preferredLanguage: s.person.preferredLanguage,
        preferredChannel: s.person.preferredChannel,
        mergedIntoPersonId: s.person.mergedIntoPersonId,
        isPlaceholder: s.person.isPlaceholder,
      },
      organization: s.organization
        ? { id: s.organization.id, legalName: s.organization.legalName, legalForm: s.organization.legalForm, roleInOrganization: role?.roleInOrganization ?? null }
        : null,
      answers: (s.customAnswers?.answers ?? {}) as Record<string, unknown>,
      reporting: {
        services: s.services.map((x) => ({ code: x.serviceCode, nameAr: x.service.nameAr, nameFr: x.service.nameFr })),
        sectors: s.sectors.map((x) => ({ code: x.sectorCode, nameAr: x.sector.nameAr, nameFr: x.sector.nameFr })),
        projectHolder: s.projectHolder,
        serviceRequest: s.serviceRequest,
        expert: s.expert,
        trainer: s.trainer,
        investor: s.investor,
      },
      documents: s.documents.map((sd) => ({
        id: sd.document.id,
        documentType: { code: sd.document.documentType.code, nameAr: sd.document.documentType.nameAr, nameFr: sd.document.documentType.nameFr },
        versions: sd.document.versions.map((v) => ({
          id: v.id,
          versionNo: v.versionNo,
          filename: v.originalFilename,
          mime: v.mimeDetected,
          size: v.sizeBytes,
          source: v.source,
          slotKey: v.uploadSlotKey,
          uploadedBy: v.uploadedByUserId ? nameOf.get(v.uploadedByUserId) ?? null : null,
          scanStatus: v.scanStatus,
          scanAttempts: v.scanAttempts,
          threat: v.scanThreat,
          createdAt: v.createdAt,
          deleted: !!v.objectDeletedAt,
        })),
      })),
      emails: s.emails,
    };
  }

  async allowedTransitions(id: string) {
    const s = await this.prisma.submission.findUnique({ where: { id }, include: { category: true } });
    if (!s) throw problems.notFound();
    const hidden = !isFlagOn(s.category.publicationFlag);
    return TRANSITIONS[s.status as SubmissionStatus]
      .filter((t) => !(t.to === 'ACCEPTED' && hidden))
      .map((t) => ({
        toStatus: t.to,
        reasonRequired: t.reasonRequired,
        reopen: !!t.reopen,
        interviewConfirmationRequired: t.to === 'ACCEPTED' && s.category.interviewRequired,
      }));
  }

  async transition(id: string, b: TransitionBody, actor: Actor) {
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.submission.findUnique({ where: { id }, include: { category: true } });
      if (!s) throw problems.notFound();
      if (s.anonymizedAt) throw problems.unprocessable('SUBMISSION_INVALID_TRANSITION', 'anonymized');
      if (s.rowVersion !== b.rowVersion) throw problems.conflict();
      const err = checkTransition({
        from: s.status as SubmissionStatus,
        to: b.toStatus,
        reason: b.reason,
        interviewConfirmed: b.interviewConfirmed,
        interviewHeldOn: b.interviewHeldOn ?? null,
        interviewRequired: s.category.interviewRequired,
        categoryPublicationBlocked: !isFlagOn(s.category.publicationFlag),
        today: todayAlgiers(),
      });
      if (err) throw problems.unprocessable(err === 'CATEGORY_HIDDEN' ? 'FORM_NOT_AVAILABLE' : err);
      const closing = isClosedStatus(b.toStatus);
      const rule = TRANSITIONS[s.status as SubmissionStatus].find((t) => t.to === b.toStatus)!;
      const updated = await tx.submission.updateMany({
        where: { id, rowVersion: b.rowVersion },
        data: {
          status: b.toStatus,
          closedAt: closing ? new Date() : null,
          rowVersion: { increment: 1 },
          lastActivityAt: new Date(),
        },
      });
      if (updated.count !== 1) throw problems.conflict();
      const interview = b.toStatus === 'ACCEPTED' && b.interviewConfirmed === true && !!b.interviewHeldOn;
      await tx.submissionStatusHistory.create({
        data: {
          submissionId: id,
          fromStatus: s.status,
          toStatus: b.toStatus,
          reasonCode: b.reasonCode ?? (rule.reopen ? 'REOPEN' : null),
          reason: b.reason?.trim() || null,
          interviewConfirmed: interview,
          interviewHeldOn: interview ? dateOnly(b.interviewHeldOn!) : null,
          changedByUserId: actor.userId ?? null,
        },
      });
      await this.audit.record(tx, actor, rule.reopen ? 'submission.reopened' : 'submission.status_changed', 'submission', id, { status: s.status }, {
        status: b.toStatus,
        reasonCode: b.reasonCode ?? null,
        interviewConfirmed: interview,
      });
      return { status: b.toStatus, rowVersion: s.rowVersion + 1 };
    });
  }

  async setAssignment(id: string, assignedAdminId: string | null, rowVersion: number, actor: Actor) {
    if (assignedAdminId && !(await this.prisma.user.findFirst({ where: { id: assignedAdminId, status: 'ACTIVE' } }))) throw problems.validation([{ key: 'assignedAdminId', message: 'invalid' }]);
    return this.simpleUpdate(id, rowVersion, actor, 'submission.assigned', { assignedAdminId }, (s) => ({ assignedAdminId: s.assignedAdminId }));
  }

  async setFollowUp(id: string, followUpAt: string | null, rowVersion: number, actor: Actor) {
    return this.simpleUpdate(id, rowVersion, actor, 'submission.follow_up_set', { followUpAt: dateOnly(followUpAt) }, (s) => ({ followUpAt: s.followUpAt }));
  }

  private async simpleUpdate(
    id: string,
    rowVersion: number,
    actor: Actor,
    action: string,
    data: Prisma.SubmissionUncheckedUpdateManyInput,
    snapshot: (s: { assignedAdminId: string | null; followUpAt: Date | null }) => Record<string, unknown>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.submission.findUnique({ where: { id } });
      if (!s) throw problems.notFound();
      const r = await tx.submission.updateMany({ where: { id, rowVersion }, data: { ...data, rowVersion: { increment: 1 }, lastActivityAt: new Date() } });
      if (r.count !== 1) throw problems.conflict();
      const after = await tx.submission.findUniqueOrThrow({ where: { id } });
      await this.audit.record(tx, actor, action, 'submission', id, snapshot(s), snapshot(after));
      return { rowVersion: after.rowVersion };
    });
  }

  /** Corrections requested by the applicant (docs/03 §3.7): status unchanged; audit keeps field keys only. */
  async correctContactDetails(
    id: string,
    b: { fullName?: string; email?: string; phone?: string; whatsapp?: string | null; city?: string; preferredLanguage?: string; preferredChannel?: string; reason: string; rowVersion: number },
    actor: Actor,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.submission.findUnique({ where: { id }, include: { person: true, organization: true, projectHolder: true } });
      if (!s) throw problems.notFound();
      if (s.anonymizedAt || s.person.isPlaceholder) throw problems.unprocessable('SUBMISSION_INVALID_TRANSITION', 'anonymized');
      const r = await tx.submission.updateMany({ where: { id, rowVersion: b.rowVersion }, data: { rowVersion: { increment: 1 }, lastActivityAt: new Date() } });
      if (r.count !== 1) throw problems.conflict();
      const changed: string[] = [];
      const data: Prisma.PersonUpdateInput = {};
      if (b.fullName !== undefined && b.fullName !== s.person.fullName) (data.fullName = b.fullName), changed.push('full_name');
      if (b.email !== undefined && normalizeEmail(b.email) !== s.person.emailNormalized) (data.emailNormalized = normalizeEmail(b.email)), changed.push('email');
      if (b.phone !== undefined && b.phone !== s.person.phoneE164) (data.phoneE164 = b.phone), changed.push('phone');
      if (b.whatsapp !== undefined && b.whatsapp !== s.person.whatsappE164) (data.whatsappE164 = b.whatsapp), changed.push('whatsapp_phone');
      if (b.city !== undefined && b.city !== s.person.city) (data.city = b.city), changed.push('city');
      if (b.preferredLanguage !== undefined && b.preferredLanguage !== s.person.preferredLanguage) (data.preferredLanguage = b.preferredLanguage), changed.push('preferred_language');
      if (b.preferredChannel !== undefined && b.preferredChannel !== s.person.preferredChannel) (data.preferredChannel = b.preferredChannel), changed.push('preferred_channel');
      if (changed.length) {
        await tx.person.update({ where: { id: s.personId }, data });
        const p = await tx.person.findUniqueOrThrow({ where: { id: s.personId } });
        await tx.submission.update({
          where: { id },
          data: {
            searchText: [s.reference, p.fullName, p.emailNormalized, p.phoneE164, s.organization?.legalName, s.projectHolder?.projectName]
              .filter(Boolean)
              .join(' ')
              .toLowerCase(),
          },
        });
      }
      await this.audit.record(tx, actor, 'submission.contact_corrected', 'submission', id, null, { fields: changed, personId: s.personId });
      return { rowVersion: s.rowVersion + 1, changed };
    });
  }

  async history(id: string) {
    const [statuses, events] = await Promise.all([
      this.prisma.submissionStatusHistory.findMany({ where: { submissionId: id }, orderBy: { createdAt: 'asc' }, include: { changedBy: { select: { displayName: true } } } }),
      this.prisma.auditEvent.findMany({
        where: {
          OR: [
            { entityType: 'submission', entityId: id },
            { entityType: 'note', after: { path: ['submissionId'], equals: id } },
            { entityType: 'document', after: { path: ['submissionId'], equals: id } },
          ],
        },
        orderBy: { occurredAt: 'asc' },
        include: { actor: { select: { displayName: true } } },
      }),
    ]);
    return {
      statuses: statuses.map((h) => ({
        id: h.id,
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        reasonCode: h.reasonCode,
        reason: h.reason,
        interviewConfirmed: h.interviewConfirmed,
        interviewHeldOn: h.interviewHeldOn,
        by: h.changedBy?.displayName ?? null,
        at: h.createdAt,
      })),
      events: events.map((e) => ({ id: e.id.toString(), action: e.action, actorType: e.actorType, by: e.actor?.displayName ?? null, at: e.occurredAt, after: e.after })),
    };
  }

  // ------------------------------------------------------------ duplicates (docs/03 §3.6, D-53, D-60)

  async possibleDuplicates(id: string) {
    const s = await this.prisma.submission.findUnique({ where: { id }, include: { person: true, organization: true } });
    if (!s) throw problems.notFound();
    const p = s.person;
    const people: Array<{ id: string; reasons: string[] }> = [];
    if (!p.isPlaceholder && !p.anonymizedAt) {
      const or: Prisma.PersonWhereInput[] = [];
      if (p.emailNormalized) or.push({ emailNormalized: p.emailNormalized });
      if (p.phoneE164) or.push({ phoneE164: p.phoneE164 });
      or.push({ fullName: { equals: p.fullName, mode: 'insensitive' }, countryCode: p.countryCode, wilayaId: p.wilayaId });
      const cands = await this.prisma.person.findMany({
        where: { id: { not: p.id }, mergedIntoPersonId: null, anonymizedAt: null, isPlaceholder: false, OR: or },
        take: 20,
      });
      const pairs = await this.prisma.personNotDuplicatePair.findMany({ where: { OR: [{ personAId: p.id }, { personBId: p.id }] } });
      const excluded = new Set(pairs.map((x) => (x.personAId === p.id ? x.personBId : x.personAId)));
      for (const c of cands) {
        if (excluded.has(c.id)) continue;
        const reasons = [];
        if (p.emailNormalized && c.emailNormalized === p.emailNormalized) reasons.push('EMAIL');
        if (p.phoneE164 && c.phoneE164 === p.phoneE164) reasons.push('PHONE');
        if (c.fullName.toLowerCase() === p.fullName.toLowerCase() && c.countryCode === p.countryCode && c.wilayaId === p.wilayaId) reasons.push('NAME_LOCATION');
        people.push({ id: c.id, reasons });
      }
    }
    const peopleDetail = await this.prisma.person.findMany({
      where: { id: { in: people.map((x) => x.id) } },
      include: { submissions: { select: { id: true, reference: true, status: true, submittedAt: true, category: { select: { code: true, nameAr: true, nameFr: true } } } } },
    });
    const merges = await this.prisma.personMerge.findMany({
      where: { reversedAt: null, OR: [{ sourcePersonId: p.id }, { targetPersonId: p.id }, { moves: { some: { submissionId: id } } }] },
      orderBy: { mergedAt: 'desc' },
    });
    let organizations: Array<{ id: string; legalName: string; submissions: number }> = [];
    if (s.organization && !s.organization.anonymizedAt) {
      const orgs = await this.prisma.organization.findMany({
        where: { id: { not: s.organization.id }, legalNameNormalized: s.organization.legalNameNormalized, wilayaId: s.organization.wilayaId, anonymizedAt: null },
        include: { _count: { select: { submissions: true } } },
        take: 10,
      });
      organizations = orgs.map((o) => ({ id: o.id, legalName: o.legalName, submissions: o._count.submissions }));
    }
    return {
      personId: p.id,
      people: people.map((x) => {
        const d = peopleDetail.find((pp) => pp.id === x.id)!;
        return { id: x.id, reasons: x.reasons, fullName: d.fullName, email: d.emailNormalized, phone: d.phoneE164, submissions: d.submissions };
      }),
      activeMerges: merges.map((m) => ({ id: m.id, sourcePersonId: m.sourcePersonId, targetPersonId: m.targetPersonId, mergedAt: m.mergedAt, reason: m.reason })),
      organizations, // information only (D-60)
    };
  }

  async link(sourcePersonId: string, targetPersonId: string, reason: string, actor: Actor) {
    if (sourcePersonId === targetPersonId) throw problems.validation([{ key: 'targetPersonId', message: 'same_person' }]);
    return this.prisma.$transaction(async (tx) => {
      const [src, tgt] = await Promise.all([tx.person.findUnique({ where: { id: sourcePersonId } }), tx.person.findUnique({ where: { id: targetPersonId } })]);
      if (!src || !tgt) throw problems.notFound();
      if (src.mergedIntoPersonId || tgt.mergedIntoPersonId || src.anonymizedAt || tgt.anonymizedAt) throw new Problem(409, 'CONFLICT', 'already merged or anonymized');
      const subs = await tx.submission.findMany({ where: { personId: src.id }, select: { id: true } });
      const merge = await tx.personMerge.create({ data: { sourcePersonId: src.id, targetPersonId: tgt.id, mergedByUserId: actor.userId!, reason } });
      if (subs.length) await tx.personMergeMove.createMany({ data: subs.map((s) => ({ mergeId: merge.id, submissionId: s.id })) });
      await tx.submission.updateMany({ where: { id: { in: subs.map((s) => s.id) } }, data: { personId: tgt.id, rowVersion: { increment: 1 } } });
      await tx.person.update({ where: { id: src.id }, data: { mergedIntoPersonId: tgt.id } });
      await this.audit.record(tx, actor, 'person.linked', 'person', src.id, null, { targetPersonId: tgt.id, mergeId: merge.id, submissions: subs.map((s) => s.id) });
      return { mergeId: merge.id, moved: subs.length };
    });
  }

  /** Undo a link: re-points exactly the moved submissions (D-53). */
  async unlink(sourcePersonId: string, reason: string, actor: Actor) {
    return this.prisma.$transaction(async (tx) => {
      const merge = await tx.personMerge.findFirst({ where: { sourcePersonId, reversedAt: null }, include: { moves: true }, orderBy: { mergedAt: 'desc' } });
      if (!merge) throw problems.notFound();
      const ids = merge.moves.map((m) => m.submissionId);
      await tx.submission.updateMany({ where: { id: { in: ids }, personId: merge.targetPersonId }, data: { personId: sourcePersonId, rowVersion: { increment: 1 } } });
      await tx.person.update({ where: { id: sourcePersonId }, data: { mergedIntoPersonId: null } });
      await tx.personMerge.update({ where: { id: merge.id }, data: { reversedAt: new Date(), reversedByUserId: actor.userId, reversalReason: reason } });
      await this.audit.record(tx, actor, 'person.unlinked', 'person', sourcePersonId, { targetPersonId: merge.targetPersonId }, { mergeId: merge.id, submissions: ids });
      return { restored: ids.length };
    });
  }

  async notDuplicate(a: string, b: string, reason: string, actor: Actor) {
    const [personAId, personBId] = a < b ? [a, b] : [b, a];
    if (personAId === personBId) throw problems.validation([{ key: 'personBId', message: 'same_person' }]);
    return this.prisma.$transaction(async (tx) => {
      await tx.personNotDuplicatePair.upsert({
        where: { personAId_personBId: { personAId, personBId } },
        update: {},
        create: { personAId, personBId, decidedByUserId: actor.userId!, reason },
      });
      await this.audit.record(tx, actor, 'person.not_duplicate', 'person', personAId, null, { personBId });
      return { ok: true };
    });
  }
}
