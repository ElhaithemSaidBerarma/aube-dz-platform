export type Bi = { ar: string; fr: string };

export const FIELD_TYPES = [
  'short_text',
  'long_text',
  'number',
  'email',
  'phone',
  'date',
  'single_choice',
  'multi_choice',
  'yes_no',
  'wilaya',
  'country',
  'sector',
  'sector_multi',
  'service_multi',
  'file_upload',
  'info',
  'consent',
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

/** core = common block (docs/08 §8.1), reporting = locked typed field, custom = free. */
export type FieldRole = 'core' | 'reporting' | 'custom';

export interface FieldOption {
  code: string;
  label: Bi;
  /** Option only shown when this feature flag is on (e.g. FINANCING_ORIENTATION). */
  flag?: string;
}

export interface FieldCondition {
  field: string;
  op: 'equals' | 'in' | 'not_equals';
  value: string | boolean | string[];
}

export interface FieldRules {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  https?: boolean;
  notFuture?: boolean;
}

export interface FormField {
  key: string;
  type: FieldType;
  step: string;
  role: FieldRole;
  label: Bi;
  help?: Bi;
  required: boolean;
  rules?: FieldRules;
  options?: FieldOption[];
  display?: 'radio' | 'dropdown' | 'chips' | 'checkboxes';
  condition?: FieldCondition;
  retired?: boolean;
  /** file_upload only */
  documentType?: string;
  maxFiles?: number;
  /** default value for new forms (e.g. country DZ) */
  defaultValue?: string | boolean;
}

export interface FormStep {
  id: string;
  title: Bi;
}

export interface FormDefinition {
  schemaVersion: 1;
  categoryCode: string;
  title: Bi;
  intro: Bi;
  confirmationMessage: Bi;
  steps: FormStep[];
  fields: FormField[];
}

export type AnswerValue = string | number | boolean | string[] | null | undefined;
export type Answers = Record<string, AnswerValue>;

/** Reference data needed to validate reference fields. */
export interface ReferenceSets {
  countries: Set<string>;
  wilayas: Set<string>; // ids as strings
  sectors: Set<string>;
  services: Set<string>;
}

export interface FlagSet {
  [flag: string]: boolean;
}
