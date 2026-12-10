import { z } from 'zod';
import { isValidPhoneNumber } from 'libphonenumber-js/min';
import type { Answers, AnswerValue, FlagSet, FormDefinition, FormField, ReferenceSets } from './types';

/** Is the field shown, given the current answers? (one-level conditions, docs/12 §12.5) */
export function isFieldVisible(field: FormField, answers: Answers, def: FormDefinition): boolean {
  if (field.retired) return false;
  return condOk(field, answers, def);
}

function condOk(field: FormField, answers: Answers, def: FormDefinition): boolean {
  const c = field.condition;
  if (!c) return true;
  const parent = def.fields.find((f) => f.key === c.field);
  if (parent && parent.condition && !condOk(parent, answers, def)) return false;
  let v = answers[c.field];
  if (v === undefined && parent?.defaultValue !== undefined) v = parent.defaultValue;
  switch (c.op) {
    case 'equals':
      return v === c.value;
    case 'not_equals':
      return v !== c.value;
    case 'in':
      return Array.isArray(c.value) && typeof v === 'string' && c.value.includes(v);
  }
}

export function visibleOptions(field: FormField, flags: FlagSet) {
  return (field.options ?? []).filter((o) => !o.flag || flags[o.flag]);
}

const PHONE = (v: string) => /^\+[1-9]\d{6,14}$/.test(v) && isValidPhoneNumber(v);

function fieldSchema(field: FormField, refs: ReferenceSets, flags: FlagSet, today: string): z.ZodTypeAny {
  const r = field.rules ?? {};
  const msg = (k: string) => ({ message: k });
  switch (field.type) {
    case 'short_text':
    case 'long_text': {
      let s = z.string().trim();
      s = s.min(Math.max(r.minLength ?? 1, 1), msg('too_short'));
      s = s.max(r.maxLength ?? (field.type === 'short_text' ? 200 : 3000), msg('too_long'));
      if (r.https)
        return s.refine((v) => {
          try {
            return new URL(v).protocol === 'https:';
          } catch {
            return false;
          }
        }, msg('invalid_url'));
      return s;
    }
    case 'email':
      return z.string().trim().toLowerCase().max(254).email(msg('invalid_email'));
    case 'phone':
      return z.string().trim().refine(PHONE, msg('invalid_phone'));
    case 'number': {
      let n = z.number({ invalid_type_error: 'invalid_number' }).int(msg('invalid_number'));
      if (r.min !== undefined) n = n.min(r.min, msg('too_small'));
      if (r.max !== undefined) n = n.max(r.max, msg('too_large'));
      return n;
    }
    case 'date':
      return z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, msg('invalid_date'))
        .refine((d) => !r.notFuture || d <= today, msg('date_in_future'));
    case 'yes_no':
      return z.boolean();
    case 'consent':
      return z.literal(true, { errorMap: () => msg('must_accept') });
    case 'single_choice': {
      const codes = visibleOptions(field, flags).map((o) => o.code);
      return z.string().refine((v) => codes.includes(v), msg('invalid_option'));
    }
    case 'multi_choice': {
      const codes = visibleOptions(field, flags).map((o) => o.code);
      return z
        .array(z.string().refine((v) => codes.includes(v), msg('invalid_option')))
        .min(field.required ? 1 : 0, msg('required'))
        .max(codes.length)
        .refine((a) => new Set(a).size === a.length, msg('duplicate_option'));
    }
    case 'country':
      return z.string().refine((v) => refs.countries.has(v), msg('invalid_option'));
    case 'wilaya':
      return z.string().refine((v) => refs.wilayas.has(v), msg('invalid_option'));
    case 'sector':
      return z.string().refine((v) => refs.sectors.has(v), msg('invalid_option'));
    case 'sector_multi':
      return z.array(z.string().refine((v) => refs.sectors.has(v), msg('invalid_option'))).min(field.required ? 1 : 0, msg('required')).max(20);
    case 'service_multi':
      return z.array(z.string().refine((v) => refs.services.has(v), msg('invalid_option'))).min(field.required ? 1 : 0, msg('required')).max(10);
    case 'file_upload':
    case 'info':
      return z.any();
  }
}

function isEmpty(v: AnswerValue): boolean {
  return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
}

export interface FieldError {
  key: string;
  message: string;
}

/**
 * Validate answers against a form definition (same code in browser and server, FRM-03).
 * Returns the cleaned answers (only visible, non-retired, non-upload fields) or errors.
 * Upload slots are checked separately (tokens), see `requiredUploadSlots`.
 */
export function validateAnswers(
  def: FormDefinition,
  answers: Answers,
  refs: ReferenceSets,
  flags: FlagSet,
  opts: { today: string; onlyStep?: string },
): { ok: true; data: Answers } | { ok: false; errors: FieldError[] } {
  const errors: FieldError[] = [];
  const data: Answers = {};
  const known = new Set(def.fields.map((f) => f.key));
  if (!opts.onlyStep) {
    for (const k of Object.keys(answers)) if (!known.has(k)) errors.push({ key: k, message: 'unknown_field' });
  }
  for (const field of def.fields) {
    if (field.retired || field.type === 'info' || field.type === 'file_upload') continue;
    if (opts.onlyStep && field.step !== opts.onlyStep) continue;
    if (!isFieldVisible(field, answers, def)) continue;
    const v = answers[field.key];
    if (isEmpty(v)) {
      if (field.required) errors.push({ key: field.key, message: field.type === 'consent' ? 'must_accept' : 'required' });
      continue;
    }
    const res = fieldSchema(field, refs, flags, opts.today).safeParse(v);
    if (!res.success) errors.push({ key: field.key, message: res.error.issues[0]?.message ?? 'invalid' });
    else data[field.key] = res.data as AnswerValue;
  }
  return errors.length ? { ok: false, errors } : { ok: true, data };
}

export function uploadSlots(def: FormDefinition, answers: Answers): FormField[] {
  return def.fields.filter((f) => f.type === 'file_upload' && !f.retired && isFieldVisible(f, answers, def));
}

/** Stable hash input for a definition (schema_sha256). */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    return (
      '{' +
      Object.keys(o)
        .filter((k) => o[k] !== undefined)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonicalJson(o[k]))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value);
}
