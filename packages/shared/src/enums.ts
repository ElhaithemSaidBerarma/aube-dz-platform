export const SUBMISSION_STATUSES = [
  'NEW',
  'UNDER_REVIEW',
  'CONTACTED',
  'ACCEPTED',
  'REJECTED',
  'COMPLETED',
  'WITHDRAWN',
] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const OPEN_STATUSES: readonly SubmissionStatus[] = ['NEW', 'UNDER_REVIEW', 'CONTACTED', 'ACCEPTED'];
export const CLOSED_STATUSES: readonly SubmissionStatus[] = ['REJECTED', 'COMPLETED', 'WITHDRAWN'];

export const BUILTIN_CATEGORIES = ['SERVICE_REQUEST', 'PROJECT_HOLDER', 'EXPERT', 'TRAINER', 'INVESTOR'] as const;
export type BuiltinCategory = (typeof BUILTIN_CATEGORIES)[number];
/** Categories whose interview confirmation is always required (D-41). */
export const INTERVIEW_LOCKED_CATEGORIES: readonly string[] = ['EXPERT', 'INVESTOR'];

export const FORM_STATUSES = ['DRAFT', 'PUBLISHED', 'DISABLED', 'ARCHIVED'] as const;
export type FormStatus = (typeof FORM_STATUSES)[number];

export const LANGUAGES = ['AR', 'FR'] as const;
export type Language = (typeof LANGUAGES)[number];

export const CONTACT_CHANNELS = ['PHONE', 'WHATSAPP', 'EMAIL'] as const;
export type PreferredChannel = (typeof CONTACT_CHANNELS)[number];

export const NOTE_KINDS = ['NOTE', 'CONTACT'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export const NOTE_CHANNELS = ['PHONE', 'WHATSAPP', 'EMAIL', 'MEETING', 'VIDEO', 'OTHER'] as const;
export type NoteChannel = (typeof NOTE_CHANNELS)[number];

export const NOTE_DIRECTIONS = ['OUTGOING', 'INCOMING'] as const;
export type NoteDirection = (typeof NOTE_DIRECTIONS)[number];

export const DOCUMENT_SOURCES = [
  'APPLICANT_UPLOAD',
  'ADMIN_EMAIL',
  'ADMIN_WHATSAPP',
  'ADMIN_IN_PERSON',
  'ADMIN_OTHER',
] as const;
export type DocumentSource = (typeof DOCUMENT_SOURCES)[number];
export const ADMIN_DOCUMENT_SOURCES = DOCUMENT_SOURCES.filter((s) => s !== 'APPLICANT_UPLOAD');

export const SCAN_STATUSES = ['PENDING_SCAN', 'CLEAN', 'INFECTED', 'SCAN_ERROR'] as const;
export type ScanStatus = (typeof SCAN_STATUSES)[number];

export const DOCUMENT_TYPES = [
  'CV',
  'BUSINESS_PLAN',
  'FEASIBILITY_STUDY',
  'TRAINING_PROGRAM',
  'PORTFOLIO',
  'COMPANY_DOCUMENT',
  'SIGNED_CONTRACT',
  'OTHER',
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/**
 * Structured reason codes for status changes (spec gap closed by decision D-63:
 * the retention job needs SPAM as a code, not as free text).
 */
export const STATUS_REASON_CODES = [
  'SPAM',
  'DUPLICATE',
  'OUT_OF_SCOPE',
  'NO_ANSWER',
  'APPLICANT_DECLINED',
  'NOT_ELIGIBLE',
  'APPLICANT_REQUEST',
  'REOPEN',
  'OTHER',
] as const;
export type StatusReasonCode = (typeof STATUS_REASON_CODES)[number];

export const ANONYMIZATION_SCOPES = ['SUBMISSION', 'PERSON'] as const;

export const PAGE_LANGUAGES = ['AR_FR', 'AR_ONLY', 'FR_ONLY'] as const;
export type PageLanguages = (typeof PAGE_LANGUAGES)[number];
export const PAGE_STATUSES = ['DRAFT', 'PUBLISHED', 'UNPUBLISHED'] as const;
export const RELEASE_STATUSES = ['BUILDING', 'READY', 'ACTIVE', 'FAILED', 'SUPERSEDED'] as const;
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];

export const SERVICE_CODES = [
  'DOMICILIATION',
  'COMPANY_CREATION',
  'ADMIN_ADVICE',
  'OPPORTUNITY_ORIENTATION',
  'STRATEGIC_STUDY',
  'LEGAL_PARTNERS',
] as const;

export const CATEGORY_ICONS = [
  'briefcase',
  'lightbulb',
  'user-star',
  'presentation',
  'handshake',
  'users',
  'calendar',
  'building',
  'graduation',
  'heart',
  'megaphone',
  'star',
] as const;
export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

export const EXPORT_COLUMNS = [
  'reference',
  'category',
  'status',
  'submittedAt',
  'fullName',
  'email',
  'phone',
  'country',
  'wilaya',
  'city',
  'organizationName',
  'preferredLanguage',
  'preferredChannel',
  'assignedAdmin',
  'followUpAt',
  'services',
  'sector',
  'projectName',
  'projectStage',
  'customAnswers',
] as const;
export type ExportColumn = (typeof EXPORT_COLUMNS)[number];
