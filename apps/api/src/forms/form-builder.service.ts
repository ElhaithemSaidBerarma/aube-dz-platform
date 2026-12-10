import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { canonicalJson, checkDefinition, newCategoryDefinition, type FormDefinition } from '@aube/forms';
import { INTERVIEW_LOCKED_CATEGORIES } from '@aube/shared';
import { isFlagOn } from '../core/config';
import { AuditService, type Actor } from '../core/audit.service';
import { Problem, problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import { ReleaseService } from '../cms/release.service';

/** Structural sanity of a posted definition (deep checks are in checkDefinition). */
const bi = z.object({ ar: z.string().max(2000), fr: z.string().max(2000) });
const definitionSchema = z
  .object({
    schemaVersion: z.literal(1),
    categoryCode: z.string(),
    title: bi,
    intro: bi,
    confirmationMessage: bi,
    steps: z.array(z.object({ id: z.string().regex(/^[a-z][a-z0-9_]{1,30}$/), title: bi }).strict()).min(1).max(10),
    fields: z
      .array(
        z
          .object({
            key: z.string(),
            type: z.string(),
            step: z.string(),
            role: z.enum(['core', 'reporting', 'custom']),
            label: bi,
            help: bi.optional(),
            required: z.boolean(),
            rules: z
              .object({ min: z.number().optional(), max: z.number().optional(), minLength: z.number().optional(), maxLength: z.number().optional(), https: z.boolean().optional(), notFuture: z.boolean().optional() })
              .strict()
              .optional(),
            options: z.array(z.object({ code: z.string().regex(/^[A-Z0-9_]{1,40}$/), label: bi, flag: z.string().optional() }).strict()).max(60).optional(),
            display: z.enum(['radio', 'dropdown', 'chips', 'checkboxes']).optional(),
            condition: z.object({ field: z.string(), op: z.enum(['equals', 'in', 'not_equals']), value: z.union([z.string(), z.boolean(), z.array(z.string())]) }).strict().optional(),
            retired: z.boolean().optional(),
            documentType: z.string().optional(),
            maxFiles: z.number().int().min(1).max(5).optional(),
            defaultValue: z.union([z.string(), z.boolean()]).optional(),
          })
          .strict(),
      )
      .max(120),
  })
  .strict();

@Injectable()
export class FormBuilderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly releases: ReleaseService,
  ) {}

  // ---------------------------------------------------------------- categories

  async listCategories() {
    const cats = await this.prisma.category.findMany({
      include: { form: { select: { id: true, status: true, visibleOnJoin: true, joinOrder: true, publishedVersionId: true, updatedAt: true } }, _count: { select: { submissions: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return cats.map((c) => ({
      id: c.id,
      code: c.code,
      kind: c.kind,
      nameAr: c.nameAr,
      nameFr: c.nameFr,
      descriptionAr: c.descriptionAr,
      descriptionFr: c.descriptionFr,
      icon: c.icon,
      interviewRequired: c.interviewRequired,
      interviewLocked: INTERVIEW_LOCKED_CATEGORIES.includes(c.code),
      publicationFlag: c.publicationFlag,
      hiddenByFlag: !isFlagOn(c.publicationFlag),
      rowVersion: c.rowVersion,
      submissions: c._count.submissions,
      form: c.form,
    }));
  }

  async createCategory(b: { code: string; nameAr: string; nameFr: string; descriptionAr: string; descriptionFr: string; icon: string }, actor: Actor) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const cat = await tx.category.create({
          data: { code: b.code, kind: 'CUSTOM', nameAr: b.nameAr, nameFr: b.nameFr, descriptionAr: b.descriptionAr, descriptionFr: b.descriptionFr, icon: b.icon, createdByUserId: actor.userId },
        });
        const maxOrder = await tx.form.aggregate({ _max: { joinOrder: true } });
        const def = newCategoryDefinition(b.code, b.nameAr, b.nameFr);
        const form = await tx.form.create({
          data: { categoryId: cat.id, currentDraft: def as unknown as Prisma.InputJsonValue, status: 'DRAFT', visibleOnJoin: true, joinOrder: (maxOrder._max.joinOrder ?? 0) + 1, updatedByUserId: actor.userId },
        });
        for (const dt of ['OTHER', 'SIGNED_CONTRACT']) await tx.documentTypeCategory.create({ data: { documentTypeCode: dt, categoryId: cat.id } });
        await this.audit.record(tx, actor, 'category.created', 'category', cat.id, null, { code: b.code, formId: form.id });
        return { id: cat.id, formId: form.id };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new Problem(409, 'CATEGORY_CODE_TAKEN');
      throw e;
    }
  }

  async updateCategory(id: string, b: { nameAr?: string; nameFr?: string; descriptionAr?: string; descriptionFr?: string; icon?: string; interviewRequired?: boolean; rowVersion: number }, actor: Actor) {
    return this.prisma.$transaction(async (tx) => {
      const c = await tx.category.findUnique({ where: { id } });
      if (!c) throw problems.notFound();
      if (INTERVIEW_LOCKED_CATEGORIES.includes(c.code) && b.interviewRequired === false) throw problems.unprocessable('VALIDATION_FAILED', 'interview required is locked for this category');
      const { rowVersion, ...data } = b;
      const r = await tx.category.updateMany({ where: { id, rowVersion }, data: { ...data, rowVersion: { increment: 1 } } });
      if (r.count !== 1) throw problems.conflict();
      await this.audit.record(tx, actor, 'category.updated', 'category', id, { interviewRequired: c.interviewRequired }, { fields: Object.keys(data), interviewRequired: b.interviewRequired ?? c.interviewRequired });
      return { rowVersion: c.rowVersion + 1 };
    }).then(async (r) => {
      await this.releases.requestSiteRelease('category.updated', actor.userId ?? null);
      return r;
    });
  }

  /** D-55: a CUSTOM category can be deleted only while its form was never published. */
  async deleteCategory(id: string, actor: Actor) {
    await this.prisma.$transaction(async (tx) => {
      const c = await tx.category.findUnique({ where: { id }, include: { form: { include: { versions: { select: { id: true }, take: 1 } } }, _count: { select: { submissions: true } } } });
      if (!c) throw problems.notFound();
      if (c.kind !== 'CUSTOM') throw new Problem(409, 'CATEGORY_ALREADY_PUBLISHED', 'built-in categories cannot be deleted');
      if ((c.form?.versions.length ?? 0) > 0 || c._count.submissions > 0) throw new Problem(409, 'CATEGORY_ALREADY_PUBLISHED');
      if (c.form) await tx.form.delete({ where: { id: c.form.id } });
      await tx.documentTypeCategory.deleteMany({ where: { categoryId: id } });
      await tx.category.delete({ where: { id } });
      await this.audit.record(tx, actor, 'category.deleted', 'category', id, { code: c.code }, null);
    });
    return { ok: true };
  }

  // ---------------------------------------------------------------- forms

  async listForms() {
    const forms = await this.prisma.form.findMany({
      include: { category: true, versions: { orderBy: { versionNo: 'desc' }, take: 1, select: { versionNo: true, publishedAt: true } } },
    });
    return forms
      .sort((a, b) => a.joinOrder - b.joinOrder)
      .map((f) => ({
        id: f.id,
        status: f.status,
        visibleOnJoin: f.visibleOnJoin,
        joinOrder: f.joinOrder,
        rowVersion: f.rowVersion,
        updatedAt: f.updatedAt,
        draft: f.currentDraft,
        publishedVersionId: f.publishedVersionId,
        lastVersion: f.versions[0] ?? null,
        category: { id: f.category.id, code: f.category.code, kind: f.category.kind, nameAr: f.category.nameAr, nameFr: f.category.nameFr, icon: f.category.icon, hiddenByFlag: !isFlagOn(f.category.publicationFlag) },
      }));
  }

  async getForm(id: string) {
    const f = (await this.listForms()).find((x) => x.id === id);
    if (!f) throw problems.notFound();
    return f;
  }

  async versions(formId: string) {
    return this.prisma.formVersion.findMany({ where: { formId }, orderBy: { versionNo: 'desc' }, select: { id: true, versionNo: true, publishedAt: true, supersededAt: true, schemaSha256: true, definition: true } });
  }

  async saveDraft(formId: string, raw: { definition: unknown; visibleOnJoin?: boolean; joinOrder?: number; rowVersion: number }, actor: Actor) {
    const parsed = definitionSchema.safeParse(raw.definition);
    if (!parsed.success) throw problems.validation(parsed.error.issues.map((i) => ({ key: i.path.join('.'), message: i.message })));
    const form = await this.prisma.form.findUnique({ where: { id: formId }, include: { category: true } });
    if (!form) throw problems.notFound();
    if (form.status === 'ARCHIVED') throw problems.unprocessable('FORM_NOT_PUBLISHABLE', 'archived');
    const def = { ...parsed.data, categoryCode: form.category.code } as FormDefinition;
    return this.prisma.$transaction(async (tx) => {
      const r = await tx.form.updateMany({
        where: { id: formId, rowVersion: raw.rowVersion },
        data: {
          currentDraft: def as unknown as Prisma.InputJsonValue,
          ...(raw.visibleOnJoin !== undefined ? { visibleOnJoin: raw.visibleOnJoin } : {}),
          ...(raw.joinOrder !== undefined ? { joinOrder: raw.joinOrder } : {}),
          updatedByUserId: actor.userId,
          rowVersion: { increment: 1 },
        },
      });
      if (r.count !== 1) throw problems.conflict();
      await this.audit.record(tx, actor, 'form.draft_saved', 'form', formId, null, { fields: def.fields.length });
      return { rowVersion: form.rowVersion + 1 };
    });
  }

  private async fieldsWithAnswers(formId: string): Promise<Set<string>> {
    const rows = await this.prisma.$queryRaw<Array<{ k: string }>>`
      SELECT DISTINCT jsonb_object_keys(a.answers) AS k
        FROM submission_custom_answers a JOIN form_versions v ON v.id = a.form_version_id
       WHERE v.form_id = ${formId}::uuid`;
    return new Set(rows.map((r) => r.k));
  }

  async validate(formId: string) {
    const form = await this.prisma.form.findUnique({ where: { id: formId }, include: { publishedVersion: true } });
    if (!form) throw problems.notFound();
    const issues = checkDefinition(form.currentDraft as unknown as FormDefinition, {
      previous: (form.publishedVersion?.definition as unknown as FormDefinition) ?? null,
      fieldsWithAnswers: await this.fieldsWithAnswers(formId),
    });
    return { ok: issues.length === 0, issues };
  }

  async publish(formId: string, actor: Actor) {
    const form = await this.prisma.form.findUnique({ where: { id: formId }, include: { category: true, publishedVersion: true } });
    if (!form) throw problems.notFound();
    if (form.status === 'ARCHIVED' || !isFlagOn(form.category.publicationFlag)) throw problems.unprocessable('FORM_NOT_PUBLISHABLE');
    const { ok, issues } = await this.validate(formId);
    if (!ok) {
      const locked = issues.some((i) => i.code === 'FORM_LOCKED_FIELD_CHANGED' || i.code === 'FIELD_TYPE_CHANGED' || i.code === 'OPTION_CODE_CHANGED');
      throw new Problem(422, locked ? 'FORM_LOCKED_FIELD_CHANGED' : 'VALIDATION_FAILED', undefined, issues.map((i) => ({ key: i.key ?? '_', message: `${i.code}: ${i.detail}` })));
    }
    const def = form.currentDraft as unknown as FormDefinition;
    const sha = createHash('sha256').update(canonicalJson(def)).digest('hex');
    const result = await this.prisma.$transaction(async (tx) => {
      const last = await tx.formVersion.aggregate({ where: { formId }, _max: { versionNo: true } });
      const v = await tx.formVersion.create({
        data: { formId, versionNo: (last._max.versionNo ?? 0) + 1, definition: def as unknown as Prisma.InputJsonValue, schemaSha256: sha, publishedByUserId: actor.userId },
      });
      if (form.publishedVersionId) await tx.formVersion.update({ where: { id: form.publishedVersionId }, data: { supersededAt: new Date() } });
      await tx.form.update({ where: { id: formId }, data: { publishedVersionId: v.id, status: 'PUBLISHED', rowVersion: { increment: 1 } } });
      await this.audit.record(tx, actor, 'form.published', 'form', formId, { versionId: form.publishedVersionId }, { versionId: v.id, versionNo: v.versionNo });
      return { versionId: v.id, versionNo: v.versionNo };
    });
    // Join page lists published forms: rebuild the site (forms themselves load live, D-58).
    await this.releases.requestSiteRelease('form.published', actor.userId ?? null);
    return result;
  }

  async lifecycle(formId: string, action: 'disable' | 'enable' | 'archive' | 'restore', actor: Actor) {
    const form = await this.prisma.form.findUnique({ where: { id: formId }, include: { category: true } });
    if (!form) throw problems.notFound();
    const map: Record<typeof action, { from: string[]; to: string }> = {
      disable: { from: ['PUBLISHED'], to: 'DISABLED' },
      enable: { from: ['DISABLED'], to: 'PUBLISHED' },
      archive: { from: ['DRAFT', 'PUBLISHED', 'DISABLED'], to: 'ARCHIVED' },
      restore: { from: ['ARCHIVED'], to: 'DISABLED' },
    };
    const m = map[action];
    if (!m.from.includes(form.status)) throw problems.unprocessable('FORM_NOT_PUBLISHABLE', `${action} not allowed from ${form.status}`);
    if (action === 'enable' && (!form.publishedVersionId || !isFlagOn(form.category.publicationFlag))) throw problems.unprocessable('FORM_NOT_PUBLISHABLE');
    await this.prisma.$transaction(async (tx) => {
      await tx.form.update({ where: { id: formId }, data: { status: action === 'restore' && !form.publishedVersionId ? 'DRAFT' : m.to, rowVersion: { increment: 1 } } });
      await this.audit.record(tx, actor, `form.${action}`, 'form', formId, { status: form.status }, { status: m.to });
    });
    await this.releases.requestSiteRelease(`form.${action}`, actor.userId ?? null);
    return { status: m.to };
  }
}
