import { z } from 'zod';
import {
  ADMIN_DOCUMENT_SOURCES,
  CATEGORY_ICONS,
  EXPORT_COLUMNS,
  NOTE_CHANNELS,
  NOTE_DIRECTIONS,
  NOTE_KINDS,
  PAGE_LANGUAGES,
  STATUS_REASON_CODES,
  SUBMISSION_STATUSES,
} from './enums';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const rowVersion = z.number().int().min(0);

export const transitionSchema = z
  .object({
    toStatus: z.enum(SUBMISSION_STATUSES),
    reasonCode: z.enum(STATUS_REASON_CODES).optional(),
    reason: z.string().trim().max(2000).optional(),
    interviewConfirmed: z.boolean().optional(),
    interviewHeldOn: isoDate.optional(),
    rowVersion,
  })
  .strict();
export type TransitionBody = z.infer<typeof transitionSchema>;

export const assignmentSchema = z.object({ assignedAdminId: z.string().uuid().nullable(), rowVersion }).strict();
export const followUpSchema = z.object({ followUpAt: isoDate.nullable(), rowVersion }).strict();

export const contactDetailsSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().toLowerCase().email().max(254).optional(),
    phone: z.string().regex(/^\+[1-9]\d{6,14}$/).optional(),
    whatsapp: z.string().regex(/^\+[1-9]\d{6,14}$/).nullable().optional(),
    city: z.string().trim().min(2).max(80).optional(),
    preferredLanguage: z.enum(['AR', 'FR']).optional(),
    preferredChannel: z.enum(['PHONE', 'WHATSAPP', 'EMAIL']).optional(),
    reason: z.string().trim().min(3).max(500),
    rowVersion,
  })
  .strict();

export const noteCreateSchema = z
  .object({
    kind: z.enum(NOTE_KINDS),
    body: z.string().trim().min(1).max(5000),
    contactChannel: z.enum(NOTE_CHANNELS).optional(),
    contactDirection: z.enum(NOTE_DIRECTIONS).optional(),
    occurredAt: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    const isContact = v.kind === 'CONTACT';
    const has = !!v.contactChannel && !!v.contactDirection && !!v.occurredAt;
    const none = !v.contactChannel && !v.contactDirection && !v.occurredAt;
    if (isContact && !has) ctx.addIssue({ code: 'custom', path: ['contactChannel'], message: 'required' });
    if (!isContact && !none) ctx.addIssue({ code: 'custom', path: ['kind'], message: 'contact_fields_only_for_contact' });
  });

export const noteVersionSchema = z
  .object({
    body: z.string().trim().min(1).max(5000),
    contactChannel: z.enum(NOTE_CHANNELS).optional(),
    contactDirection: z.enum(NOTE_DIRECTIONS).optional(),
    occurredAt: z.string().datetime({ offset: true }).optional(),
    rowVersion,
  })
  .strict();

export const adminUploadMetaSchema = z.object({
  documentType: z.enum([
    'CV',
    'BUSINESS_PLAN',
    'FEASIBILITY_STUDY',
    'TRAINING_PROGRAM',
    'PORTFOLIO',
    'COMPANY_DOCUMENT',
    'SIGNED_CONTRACT',
    'OTHER',
  ]),
  source: z.enum(ADMIN_DOCUMENT_SOURCES as unknown as [string, ...string[]]),
});

export const linkPersonSchema = z.object({ targetPersonId: z.string().uuid(), reason: z.string().trim().min(3).max(500) }).strict();
export const unlinkPersonSchema = z.object({ reason: z.string().trim().min(3).max(500) }).strict();
export const notDuplicateSchema = z
  .object({ personAId: z.string().uuid(), personBId: z.string().uuid(), reason: z.string().trim().min(3).max(500) })
  .strict();

export const anonymizeSubmissionSchema = z
  .object({
    reason: z.string().trim().min(3).max(500),
    confirmReference: z.string(),
    legalRetentionOverride: z.string().trim().max(500).optional(),
  })
  .strict();
export const anonymizePersonSchema = z
  .object({
    reason: z.string().trim().min(3).max(500),
    confirmName: z.string(),
    legalRetentionOverride: z.string().trim().max(500).optional(),
  })
  .strict();

export const submissionListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().refine((n) => [25, 50, 100].includes(n)).default(25),
  q: z.string().trim().max(120).optional(),
  categoryId: z.string().uuid().optional(),
  status: z.enum(SUBMISSION_STATUSES).optional(),
  service: z.string().max(40).optional(),
  country: z.string().length(2).optional(),
  wilaya: z.coerce.number().int().optional(),
  sector: z.string().max(40).optional(),
  assignedAdminId: z.string().uuid().optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  includeClosed: z.enum(['true', 'false']).optional(),
  followUpDue: z.enum(['true', 'false']).optional(),
  sort: z.enum(['submittedAt', '-submittedAt', 'status', 'reference', 'followUpAt']).default('-submittedAt'),
});
export type SubmissionListQuery = z.infer<typeof submissionListQuerySchema>;

export const exportSchema = z
  .object({
    filter: submissionListQuerySchema.omit({ page: true, pageSize: true, sort: true }).partial(),
    columns: z.array(z.enum(EXPORT_COLUMNS)).min(1),
  })
  .strict();

export const auditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  actorUserId: z.string().uuid().optional(),
  action: z.string().max(80).optional(),
  entityType: z.string().max(60).optional(),
  entityId: z.string().uuid().optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

export const categoryCreateSchema = z
  .object({
    code: z.string().regex(/^[A-Z][A-Z_]{2,39}$/),
    nameAr: z.string().trim().min(2).max(80),
    nameFr: z.string().trim().min(2).max(80),
    descriptionAr: z.string().trim().max(400).default(''),
    descriptionFr: z.string().trim().max(400).default(''),
    icon: z.enum(CATEGORY_ICONS),
  })
  .strict();
export const categoryUpdateSchema = z
  .object({
    nameAr: z.string().trim().min(2).max(80).optional(),
    nameFr: z.string().trim().min(2).max(80).optional(),
    descriptionAr: z.string().trim().max(400).optional(),
    descriptionFr: z.string().trim().max(400).optional(),
    icon: z.enum(CATEGORY_ICONS).optional(),
    interviewRequired: z.boolean().optional(),
    rowVersion,
  })
  .strict();

export const pageCreateSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(60),
    languages: z.enum(PAGE_LANGUAGES),
    titleAr: z.string().max(120).default(''),
    titleFr: z.string().max(120).default(''),
  })
  .strict();

export const pageDraftSchema = z
  .object({
    puckData: z.object({ content: z.array(z.any()), root: z.any(), zones: z.any().optional() }).passthrough(),
    seoTitle: z.string().max(120).default(''),
    seoDescription: z.string().max(300).default(''),
    rowVersion,
  })
  .strict();

const bilingual = z.object({ ar: z.string().max(400), fr: z.string().max(400) });
export const siteSettingsSchema = z
  .object({
    contacts: z.object({
      addressAr: z.string().max(300),
      addressFr: z.string().max(300),
      phoneDz: z.string().max(40),
      phoneFr: z.string().max(40),
      whatsapp: z.string().regex(/^\+[1-9]\d{6,14}$/),
      email: z.string().email(),
      emailBackup: z.string().email().or(z.literal('')),
      instagram: z.string().max(80),
      tiktok: z.string().max(80),
      linktree: z.string().max(120),
    }),
    menu: z.array(z.object({ slug: z.string().max(60), label: bilingual })).max(10),
    footerLinks: z.array(z.object({ slug: z.string().max(60), label: bilingual })).max(12),
    seoImageMediaId: z.string().uuid().nullable(),
    maintenanceMode: z.boolean(),
    maintenanceMessage: bilingual,
  })
  .strict();
export type SiteSettings = z.infer<typeof siteSettingsSchema>;
