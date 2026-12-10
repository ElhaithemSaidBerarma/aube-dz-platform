import { useMemo, useState, type ReactNode } from 'react';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';
import type { AnswerValue, FlagSet, FormField } from '../types';
import { visibleOptions } from '../validate';
import { fieldError, tr, type Lang } from './strings';

export interface RefItem {
  code: string;
  nameAr: string;
  nameFr: string;
  dialCode?: string;
  number?: string;
}
export interface RefLists {
  countries: RefItem[];
  wilayas: RefItem[];
  sectors: RefItem[];
  services: RefItem[];
}

export interface UploadItem {
  id: string;
  filename: string;
  size: number;
  status: 'uploading' | 'done' | 'error';
  progress: number;
  token?: string;
  error?: string;
  file?: File;
}

const L = (lang: Lang, b: { ar: string; fr: string } | undefined) => (b ? (lang === 'ar' ? b.ar || b.fr : b.fr || b.ar) : '');
const name = (lang: Lang, r: RefItem) => (lang === 'ar' ? r.nameAr : r.nameFr);

export function FieldShell({ field, lang, error, children, htmlFor }: { field: FormField; lang: Lang; error?: string; children: ReactNode; htmlFor?: string }) {
  const id = `f-${field.key}`;
  return (
    <div className="mb-5" data-field={field.key}>
      {field.type !== 'consent' && field.type !== 'info' && (
        <label className="adz-label" htmlFor={htmlFor ?? id} id={`${id}-label`}>
          {L(lang, field.label)}
          {field.required ? (
            <span className="ms-1 text-danger" aria-hidden="true">
              *
            </span>
          ) : (
            <span className="ms-2 text-xs font-medium text-slate">({tr(lang, 'optional')})</span>
          )}
        </label>
      )}
      {children}
      {field.help && L(lang, field.help) && (
        <p id={`${id}-help`} className="mt-1 text-xs text-slate">
          {L(lang, field.help)}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-bold text-danger">
          {fieldError(lang, error)}
        </p>
      )}
    </div>
  );
}

function PhoneInput({ id, value, onChange, lang, countries, defaultCountry, invalid, describedBy }: { id: string; value: string; onChange: (v: string) => void; lang: Lang; countries: RefItem[]; defaultCountry: string; invalid: boolean; describedBy?: string }) {
  const initial = useMemo(() => {
    const p = value ? parsePhoneNumberFromString(value) : undefined;
    return { cc: (p?.country as string) ?? defaultCountry ?? 'DZ', national: p ? p.nationalNumber.toString() : value?.replace(/^\+\d+/, '') ?? '' };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [cc, setCc] = useState(initial.cc);
  const [national, setNational] = useState(initial.national);
  const sorted = useMemo(() => [...countries].sort((a, b) => (a.code === 'DZ' ? -1 : b.code === 'DZ' ? 1 : a.code === 'FR' ? -1 : b.code === 'FR' ? 1 : name(lang, a).localeCompare(name(lang, b)))), [countries, lang]);
  const emit = (c: string, n: string) => {
    const digits = n.replace(/[^\d+]/g, '');
    if (!digits) return onChange('');
    const p = parsePhoneNumberFromString(digits, c as CountryCode);
    const dial = countries.find((x) => x.code === c)?.dialCode ?? '';
    onChange(p?.number ?? `${dial}${digits.replace(/^0+/, '')}`);
  };
  return (
    <div className="flex gap-2" dir="ltr">
      <select
        aria-label={tr(lang, 'phoneCountry')}
        className="adz-input w-[118px] shrink-0 px-2"
        value={cc}
        onChange={(e) => {
          setCc(e.target.value);
          emit(e.target.value, national);
        }}
      >
        {sorted.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} {c.dialCode}
          </option>
        ))}
      </select>
      <input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        className="adz-input"
        value={national}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(e) => {
          setNational(e.target.value);
          emit(cc, e.target.value);
        }}
      />
    </div>
  );
}

export function FieldInput({
  field,
  lang,
  value,
  onChange,
  refs,
  flags,
  error,
  answers,
}: {
  field: FormField;
  lang: Lang;
  value: AnswerValue;
  onChange: (v: AnswerValue) => void;
  refs: RefLists;
  flags: FlagSet;
  error?: string;
  answers: Record<string, AnswerValue>;
}) {
  const id = `f-${field.key}`;
  const describedBy = [field.help ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  const common = { id, 'aria-invalid': !!error, 'aria-describedby': describedBy, 'aria-required': field.required };
  const opts = visibleOptions(field, flags);
  switch (field.type) {
    case 'short_text':
      return <input {...common} className="adz-input" type="text" value={(value as string) ?? ''} maxLength={field.rules?.maxLength ?? 200} onChange={(e) => onChange(e.target.value)} dir={field.rules?.https ? 'ltr' : undefined} />;
    case 'long_text':
      return <textarea {...common} className="adz-input" rows={5} value={(value as string) ?? ''} maxLength={field.rules?.maxLength ?? 3000} onChange={(e) => onChange(e.target.value)} />;
    case 'email':
      return <input {...common} className="adz-input" type="email" dir="ltr" autoComplete="email" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'number':
      return (
        <input
          {...common}
          className="adz-input max-w-[200px]"
          type="number"
          inputMode="numeric"
          dir="ltr"
          min={field.rules?.min}
          max={field.rules?.max}
          value={value === undefined || value === null ? '' : String(value)}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
        />
      );
    case 'date':
      return <input {...common} className="adz-input max-w-[220px]" type="date" dir="ltr" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'phone':
      return (
        <PhoneInput
          id={id}
          value={(value as string) ?? ''}
          onChange={(v) => onChange(v)}
          lang={lang}
          countries={refs.countries}
          defaultCountry={(answers.country_of_residence as string) || 'DZ'}
          invalid={!!error}
          describedBy={describedBy}
        />
      );
    case 'yes_no':
      return (
        <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex gap-2">
          {[true, false].map((b) => (
            <button
              key={String(b)}
              type="button"
              role="radio"
              aria-checked={value === b}
              onClick={() => onChange(b)}
              className={`adz-btn adz-btn-sm h-10 min-w-[84px] border ${value === b ? 'border-indigo bg-indigo text-white' : 'border-line bg-white text-indigo'}`}
            >
              {tr(lang, b ? 'yes' : 'no')}
            </button>
          ))}
        </div>
      );
    case 'single_choice':
      if (field.display === 'dropdown' || opts.length > 6)
        return (
          <select {...common} className="adz-input" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
            <option value="">{tr(lang, 'select')}</option>
            {opts.map((o) => (
              <option key={o.code} value={o.code}>
                {L(lang, o.label)}
              </option>
            ))}
          </select>
        );
      return (
        <div role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={describedBy} className="flex flex-wrap gap-2">
          {opts.map((o) => (
            <label key={o.code} className={`flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-bold transition-colors ${value === o.code ? 'border-indigo bg-indigo-soft text-indigo' : 'border-line bg-white text-night hover:border-indigo'}`}>
              <input type="radio" name={field.key} className="accent-[#2E2A7A]" checked={value === o.code} onChange={() => onChange(o.code)} />
              {L(lang, o.label)}
            </label>
          ))}
        </div>
      );
    case 'multi_choice':
    case 'sector_multi':
    case 'service_multi': {
      const list =
        field.type === 'multi_choice'
          ? opts.map((o) => ({ code: o.code, label: L(lang, o.label) }))
          : (field.type === 'sector_multi' ? refs.sectors : refs.services).map((r) => ({ code: r.code, label: name(lang, r) }));
      const arr = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div role="group" aria-labelledby={`${id}-label`} aria-describedby={describedBy} className="flex flex-wrap gap-2">
          {list.map((o) => {
            const on = arr.includes(o.code);
            return (
              <button
                key={o.code}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(on ? arr.filter((c) => c !== o.code) : [...arr, o.code])}
                className={`rounded-full border px-4 py-2 text-sm font-bold transition-colors ${on ? 'border-indigo bg-indigo text-white' : 'border-line bg-white text-night hover:border-indigo'}`}
              >
                {on ? '✓ ' : ''}
                {o.label}
              </button>
            );
          })}
        </div>
      );
    }
    case 'country':
    case 'wilaya':
    case 'sector': {
      const list = field.type === 'country' ? refs.countries : field.type === 'wilaya' ? refs.wilayas : refs.sectors;
      const sorted = field.type === 'country' ? [...list].sort((a, b) => (a.code === 'DZ' ? -1 : b.code === 'DZ' ? 1 : a.code === 'FR' ? -1 : b.code === 'FR' ? 1 : name(lang, a).localeCompare(name(lang, b), lang))) : list;
      return (
        <select {...common} className="adz-input" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
          <option value="">{tr(lang, 'select')}</option>
          {sorted.map((r) => (
            <option key={r.code} value={r.code}>
              {field.type === 'wilaya' ? `${r.number ?? r.code} - ${name(lang, r)}` : name(lang, r)}
            </option>
          ))}
        </select>
      );
    }
    case 'consent':
      return null;
    default:
      return null;
  }
}

export function formatAnswer(field: FormField, v: AnswerValue, lang: Lang, refs: RefLists): string {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return '—';
  const find = (list: RefItem[], c: string) => list.find((x) => x.code === c);
  switch (field.type) {
    case 'yes_no':
    case 'consent':
      return tr(lang, v ? 'yes' : 'no');
    case 'single_choice':
      return L(lang, field.options?.find((o) => o.code === v)?.label) || String(v);
    case 'multi_choice':
      return (v as string[]).map((c) => L(lang, field.options?.find((o) => o.code === c)?.label) || c).join('، ');
    case 'country':
      return (find(refs.countries, String(v)) && name(lang, find(refs.countries, String(v))!)) || String(v);
    case 'wilaya':
      return (find(refs.wilayas, String(v)) && name(lang, find(refs.wilayas, String(v))!)) || String(v);
    case 'sector':
      return (find(refs.sectors, String(v)) && name(lang, find(refs.sectors, String(v))!)) || String(v);
    case 'sector_multi':
      return (v as string[]).map((c) => (find(refs.sectors, c) ? name(lang, find(refs.sectors, c)!) : c)).join('، ');
    case 'service_multi':
      return (v as string[]).map((c) => (find(refs.services, c) ? name(lang, find(refs.services, c)!) : c)).join('، ');
    default:
      return String(v);
  }
}

export function UploadSlot({
  field,
  lang,
  items,
  onPick,
  onRemove,
  onRetry,
  disabled,
}: {
  field: FormField;
  lang: Lang;
  items: UploadItem[];
  onPick: (f: File) => void;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
  disabled?: boolean;
}) {
  const max = field.maxFiles ?? 1;
  const id = `u-${field.key}`;
  return (
    <div className="mb-4 rounded-lg border border-line bg-mist p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold text-indigo">
            {L(lang, field.label)} <span className="text-xs font-medium text-slate">({field.required ? tr(lang, 'required') : tr(lang, 'optional')})</span>
          </p>
          <p className="text-xs text-slate">{tr(lang, 'fileHint')}</p>
        </div>
        {items.length < max && (
          <label htmlFor={id} className={`adz-btn adz-btn-outline adz-btn-sm cursor-pointer ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
            📎 {tr(lang, 'attach')}
            <input
              id={id}
              type="file"
              className="sr-only"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              disabled={disabled}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onPick(f);
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>
      {items.length > 0 && (
        <ul className="mt-3 space-y-2">
          {items.map((it) => (
            <li key={it.id} className="flex flex-wrap items-center gap-3 rounded-md bg-white p-3 text-sm">
              <span className="ltr min-w-0 flex-1 truncate font-bold text-night">{it.filename}</span>
              <span className="ltr text-xs text-slate">{(it.size / 1024 / 1024).toFixed(1)} MB</span>
              {it.status === 'uploading' && (
                <span className="flex items-center gap-2 text-xs text-slate">
                  <span className="h-1.5 w-24 overflow-hidden rounded bg-line">
                    <span className="block h-full bg-turquoise" style={{ width: `${it.progress}%` }} />
                  </span>
                  {tr(lang, 'uploading')}
                </span>
              )}
              {it.status === 'done' && <span className="text-xs font-bold text-turquoise-text">✓ {tr(lang, 'uploaded')}</span>}
              {it.status === 'error' && (
                <span className="flex items-center gap-2 text-xs font-bold text-danger" role="alert">
                  {it.error || tr(lang, 'uploadFailed')}
                  {it.file && (
                    <button type="button" className="underline" onClick={() => onRetry(it.id)}>
                      {tr(lang, 'retry')}
                    </button>
                  )}
                </span>
              )}
              {it.status !== 'uploading' && (
                <button type="button" className="text-xs font-bold text-slate underline" onClick={() => onRemove(it.id)}>
                  {tr(lang, 'remove')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
