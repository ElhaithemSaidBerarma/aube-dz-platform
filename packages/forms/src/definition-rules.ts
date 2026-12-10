import { CORE_FIELD_KEYS } from './core-fields';
import { FIELD_TYPES, type FormDefinition, type FormField } from './types';

export interface DefinitionIssue {
  code:
    | 'FORM_LOCKED_FIELD_CHANGED'
    | 'DUPLICATE_KEY'
    | 'INVALID_KEY'
    | 'MISSING_TRANSLATION'
    | 'UNKNOWN_STEP'
    | 'INVALID_CONDITION'
    | 'MISSING_OPTIONS'
    | 'OPTION_CODE_CHANGED'
    | 'FIELD_TYPE_CHANGED'
    | 'TOO_MANY_UPLOADS'
    | 'INVALID_TYPE';
  key?: string;
  detail: string;
}

const KEY_RE = /^[a-z][a-z0-9_]{1,59}$/;

/**
 * Rules of docs/12 §12.5–12.6 and BR-15:
 * - locked (core/reporting) fields of the previous published version cannot be removed,
 *   retyped, made optional, nor have option codes removed;
 * - fields with answers cannot be deleted, only retired;
 * - keys immutable and unique; option codes immutable;
 * - AR/FR translations complete.
 */
export function checkDefinition(
  draft: FormDefinition,
  ctx: { previous?: FormDefinition | null; fieldsWithAnswers?: Set<string> },
): DefinitionIssue[] {
  const issues: DefinitionIssue[] = [];
  const stepIds = new Set(draft.steps.map((s) => s.id));
  const seen = new Set<string>();
  const bi = (b: { ar: string; fr: string } | undefined, key: string, what: string) => {
    if (!b || !b.ar?.trim() || !b.fr?.trim()) issues.push({ code: 'MISSING_TRANSLATION', key, detail: what });
  };
  bi(draft.title, '_form', 'title');
  bi(draft.confirmationMessage, '_form', 'confirmationMessage');
  for (const s of draft.steps) bi(s.title, s.id, 'step title');

  // Core block must be present and untouched in type/required.
  for (const k of CORE_FIELD_KEYS) {
    if (!draft.fields.some((f) => f.key === k && f.role === 'core' && !f.retired))
      issues.push({ code: 'FORM_LOCKED_FIELD_CHANGED', key: k, detail: 'core field missing' });
  }

  let uploads = 0;
  for (const f of draft.fields) {
    if (!KEY_RE.test(f.key)) issues.push({ code: 'INVALID_KEY', key: f.key, detail: 'key format' });
    if (seen.has(f.key)) issues.push({ code: 'DUPLICATE_KEY', key: f.key, detail: 'duplicate key' });
    seen.add(f.key);
    if (!(FIELD_TYPES as readonly string[]).includes(f.type)) issues.push({ code: 'INVALID_TYPE', key: f.key, detail: f.type });
    if (!stepIds.has(f.step) && f.step !== 'review') issues.push({ code: 'UNKNOWN_STEP', key: f.key, detail: f.step });
    bi(f.label, f.key, 'label');
    if ((f.type === 'single_choice' || f.type === 'multi_choice') && !(f.options && f.options.length >= 1))
      issues.push({ code: 'MISSING_OPTIONS', key: f.key, detail: 'options required' });
    for (const o of f.options ?? []) bi(o.label, `${f.key}.${o.code}`, 'option label');
    if (f.type === 'file_upload' && !f.retired) uploads++;
    if (f.condition) {
      const idx = draft.fields.findIndex((x) => x.key === f.condition!.field);
      const self = draft.fields.indexOf(f);
      if (idx < 0 || idx >= self) issues.push({ code: 'INVALID_CONDITION', key: f.key, detail: 'condition must reference an earlier field' });
    }
  }
  if (uploads > 5) issues.push({ code: 'TOO_MANY_UPLOADS', detail: 'max 5 upload slots' });

  const prev = ctx.previous;
  if (prev) {
    const byKey = new Map(draft.fields.map((f) => [f.key, f] as const));
    for (const pf of prev.fields) {
      const nf = byKey.get(pf.key);
      const locked = pf.role === 'core' || pf.role === 'reporting';
      if (!nf) {
        if (locked) issues.push({ code: 'FORM_LOCKED_FIELD_CHANGED', key: pf.key, detail: 'locked field removed' });
        else if (ctx.fieldsWithAnswers?.has(pf.key))
          issues.push({ code: 'FORM_LOCKED_FIELD_CHANGED', key: pf.key, detail: 'field has answers: retire it instead' });
        continue;
      }
      if (nf.type !== pf.type) issues.push({ code: 'FIELD_TYPE_CHANGED', key: pf.key, detail: 'type is immutable; add a new field' });
      if (locked) {
        if (nf.role !== pf.role) issues.push({ code: 'FORM_LOCKED_FIELD_CHANGED', key: pf.key, detail: 'role changed' });
        if (pf.required && !nf.required) issues.push({ code: 'FORM_LOCKED_FIELD_CHANGED', key: pf.key, detail: 'made optional' });
        if (nf.retired) issues.push({ code: 'FORM_LOCKED_FIELD_CHANGED', key: pf.key, detail: 'locked field retired' });
        if (JSON.stringify(nf.condition ?? null) !== JSON.stringify(pf.condition ?? null) && pf.role === 'core')
          issues.push({ code: 'FORM_LOCKED_FIELD_CHANGED', key: pf.key, detail: 'condition changed' });
        const newCodes = new Set((nf.options ?? []).map((o) => o.code));
        for (const o of pf.options ?? [])
          if (!newCodes.has(o.code)) issues.push({ code: 'OPTION_CODE_CHANGED', key: pf.key, detail: `option ${o.code} removed` });
      }
    }
  }
  return issues;
}

export function isLocked(f: FormField): boolean {
  return f.role === 'core' || f.role === 'reporting';
}

/** Generate a stable, unique field key from a label. */
export function generateFieldKey(label: string, existing: Set<string>): string {
  let base = label
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  if (!/^[a-z]/.test(base)) base = 'q_' + base;
  if (base.length < 3) base = 'question';
  let k = base;
  let i = 2;
  while (existing.has(k)) k = `${base}_${i++}`;
  return k;
}
