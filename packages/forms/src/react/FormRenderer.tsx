import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AnswerValue, Answers, FlagSet, FormDefinition, FormField } from '../types';
import { REVIEW_STEP_ID } from '../core-fields';
import { isFieldVisible, validateAnswers, type FieldError } from '../validate';
import { FieldInput, FieldShell, UploadSlot, formatAnswer, type RefLists, type UploadItem } from './fields';
import { tr, type Lang } from './strings';

export interface FormRendererProps {
  definition: FormDefinition;
  lang: Lang;
  refs: RefLists;
  flags: FlagSet;
  answers: Answers;
  onChange: (a: Answers) => void;
  uploads: Record<string, UploadItem[]>;
  onUpload?: (slotKey: string, file: File) => void;
  onRemoveUpload?: (slotKey: string, id: string) => void;
  onRetryUpload?: (slotKey: string, id: string) => void;
  mode: 'live' | 'preview';
  privacyHref: string;
  onSubmit?: () => void;
  submitting?: boolean;
  submitError?: ReactNode;
  serverErrors?: FieldError[];
  notice?: ReactNode;
  today: string;
}

const L = (lang: Lang, b: { ar: string; fr: string } | undefined) => (b ? (lang === 'ar' ? b.ar || b.fr : b.fr || b.ar) : '');

function Arrow({ back }: { back?: boolean }) {
  return (
    <svg className={back ? '' : 'adz-flip-rtl'} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {back ? <path d="M19 12H5M11 6l-6 6 6 6" className="adz-flip-rtl" /> : <path d="M5 12h14M13 6l6 6-6 6" />}
    </svg>
  );
}

export function FormRenderer(p: FormRendererProps) {
  const { definition: def, lang } = p;
  const steps = useMemo(() => [...def.steps.filter((s) => s.id !== REVIEW_STEP_ID), { id: REVIEW_STEP_ID, title: { ar: tr('ar', 'review'), fr: tr('fr', 'review') } }], [def]);
  const [stepIdx, setStepIdx] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const topRef = useRef<HTMLDivElement>(null);
  const step = steps[stepIdx];
  const isReview = step.id === REVIEW_STEP_ID;

  // seed default values (e.g. applicant type, country DZ) into the answers so they are submitted
  useEffect(() => {
    const missing = def.fields.filter((f) => f.defaultValue !== undefined && p.answers[f.key] === undefined);
    if (missing.length) p.onChange({ ...Object.fromEntries(missing.map((f) => [f.key, f.defaultValue as AnswerValue])), ...p.answers });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def, p.answers]);

  useEffect(() => {
    if (p.serverErrors?.length) {
      const e: Record<string, string> = {};
      for (const x of p.serverErrors) e[x.key] = x.message;
      setErrors(e);
      const firstStep = steps.findIndex((s) => def.fields.some((f) => f.step === s.id && e[f.key]));
      if (firstStep >= 0) setStepIdx(firstStep);
    }
  }, [p.serverErrors, def, steps]);

  const set = (key: string, v: AnswerValue) => {
    const next = { ...p.answers, [key]: v };
    if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) delete next[key];
    p.onChange(next);
    if (errors[key]) setErrors(({ [key]: _, ...rest }) => rest);
  };

  const validateStep = (id: string) => {
    const r = validateAnswers(def, p.answers, refSets(p.refs), p.flags, { today: p.today, onlyStep: id });
    const e: Record<string, string> = {};
    if (!r.ok) for (const x of r.errors) e[x.key] = x.message;
    // required upload slots
    for (const f of def.fields)
      if (f.step === id && f.type === 'file_upload' && f.required && !f.retired && isFieldVisible(f, p.answers, def) && !(p.uploads[f.key] ?? []).some((u) => u.status === 'done')) e[f.key] = 'required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const go = (i: number) => {
    setStepIdx(i);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const next = () => {
    if (p.mode === 'preview' || validateStep(step.id)) go(Math.min(stepIdx + 1, steps.length - 1));
    else setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus(), 50);
  };
  const submit = () => {
    // validate everything (all steps + consents)
    const r = validateAnswers(def, p.answers, refSets(p.refs), p.flags, { today: p.today });
    if (!r.ok) {
      const e: Record<string, string> = {};
      for (const x of r.errors) e[x.key] = x.message;
      setErrors(e);
      const firstStep = steps.findIndex((s) => def.fields.some((f) => f.step === s.id && e[f.key]));
      if (firstStep >= 0 && firstStep !== stepIdx) go(firstStep);
      return;
    }
    p.onSubmit?.();
  };

  const fieldsOf = (id: string) => def.fields.filter((f) => f.step === id && !f.retired && isFieldVisible(f, p.answers, def));
  const uploading = Object.values(p.uploads).some((l) => l.some((u) => u.status === 'uploading'));

  const renderField = (f: FormField) => {
    if (f.type === 'info')
      return (
        <p key={f.key} className="mb-5 rounded-md bg-indigo-soft p-4 text-sm leading-6 text-indigo">
          {L(lang, f.label)}
        </p>
      );
    if (f.type === 'file_upload')
      return (
        <div key={f.key} data-field={f.key}>
          <UploadSlot
            field={f}
            lang={lang}
            items={p.uploads[f.key] ?? []}
            disabled={p.mode === 'preview'}
            onPick={(file) => p.onUpload?.(f.key, file)}
            onRemove={(id) => p.onRemoveUpload?.(f.key, id)}
            onRetry={(id) => p.onRetryUpload?.(f.key, id)}
          />
          {errors[f.key] && <p className="-mt-2 mb-4 text-xs font-bold text-danger">{tr(lang, 'fixErrors')}</p>}
        </div>
      );
    return (
      <FieldShell key={f.key} field={f} lang={lang} error={errors[f.key]}>
        <FieldInput field={f} lang={lang} value={p.answers[f.key] ?? f.defaultValue} onChange={(v) => set(f.key, v)} refs={p.refs} flags={p.flags} error={errors[f.key]} answers={p.answers} />
      </FieldShell>
    );
  };

  const reviewFields = def.fields.filter((f) => f.step !== REVIEW_STEP_ID && f.type !== 'info' && f.type !== 'file_upload' && f.type !== 'consent' && !f.retired && isFieldVisible(f, p.answers, def));
  const consents = def.fields.filter((f) => f.type === 'consent' && !f.retired);

  return (
    <div ref={topRef} className="scroll-mt-24">
      {p.mode === 'preview' && <p className="mb-4 rounded-md bg-[#FEF3C7] p-3 text-center text-sm font-bold text-[#92400E]">{tr(lang, 'previewBanner')}</p>}
      {p.notice}
      <header className="mb-6">
        <h1 className="text-2xl md:text-3xl">{L(lang, def.title)}</h1>
        {L(lang, def.intro) && <p className="mt-2 text-slate">{L(lang, def.intro)}</p>}
      </header>
      <nav aria-label={tr(lang, 'step')} className="adz-card mb-6 overflow-x-auto p-2">
        <ol className="flex min-w-max gap-2">
          {steps.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => (i < stepIdx || p.mode === 'preview' ? go(i) : undefined)}
                aria-current={i === stepIdx ? 'step' : undefined}
                className={`rounded-md px-4 py-2 text-sm font-bold whitespace-nowrap ${i === stepIdx ? 'bg-indigo text-white' : i < stepIdx ? 'bg-turquoise-soft text-turquoise-text' : 'bg-mist text-slate'}`}
              >
                <span className="ltr">{i + 1}.</span> {L(lang, s.title)}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <section className="adz-card p-5 md:p-8" aria-live="polite">
        <h2 className="mb-6 text-xl">
          <span className="ltr">{stepIdx + 1}.</span> {L(lang, step.title)}
        </h2>
        {!isReview && <div>{fieldsOf(step.id).map(renderField)}</div>}
        {isReview && (
          <div>
            <p className="mb-4 text-slate">{tr(lang, 'reviewIntro')}</p>
            {steps
              .filter((s) => s.id !== REVIEW_STEP_ID)
              .map((s, si) => {
                const fs = reviewFields.filter((f) => f.step === s.id);
                const ups = def.fields.filter((f) => f.step === s.id && f.type === 'file_upload').flatMap((f) => (p.uploads[f.key] ?? []).filter((u) => u.status === 'done'));
                if (!fs.length && !ups.length) return null;
                return (
                  <div key={s.id} className="mb-5 rounded-lg border border-line">
                    <div className="flex items-center justify-between border-b border-line bg-mist px-4 py-2">
                      <h3 className="text-base">{L(lang, s.title)}</h3>
                      <button type="button" className="text-sm font-bold text-turquoise-text underline" onClick={() => go(si)}>
                        {tr(lang, 'edit')}
                      </button>
                    </div>
                    <dl className="divide-y divide-line">
                      {fs.map((f) => (
                        <div key={f.key} className="grid gap-1 px-4 py-2 sm:grid-cols-[200px_minmax(0,1fr)]">
                          <dt className="text-sm text-slate">{L(lang, f.label)}</dt>
                          <dd className={`min-w-0 whitespace-pre-wrap text-sm font-bold text-night [overflow-wrap:anywhere] ${f.type === "email" || f.type === "phone" ? "ltr" : ""}`}>{formatAnswer(f, p.answers[f.key] ?? f.defaultValue, lang, p.refs)}</dd>
                        </div>
                      ))}
                      {ups.map((u) => (
                        <div key={u.id} className="grid gap-1 px-4 py-2 sm:grid-cols-[220px_1fr]">
                          <dt className="text-sm text-slate">📎</dt>
                          <dd className="ltr text-start text-sm font-bold">{u.filename}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                );
              })}
            {Object.values(p.uploads).some((l) => l.length) && <p className="mb-4 text-sm text-slate">{tr(lang, 'filesStillScanning')}</p>}
            <div className="space-y-3 rounded-lg bg-mist p-4">
              {consents.map((f) => (
                <div key={f.key} data-field={f.key}>
                  <label className="flex cursor-pointer items-start gap-3 text-sm font-bold text-night">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-5 w-5 shrink-0 accent-[#2E2A7A]"
                      checked={p.answers[f.key] === true}
                      aria-invalid={!!errors[f.key]}
                      onChange={(e) => set(f.key, e.target.checked ? true : undefined)}
                    />
                    <span>
                      {L(lang, f.label)}
                      {f.key === 'privacy_ack' && (
                        <>
                          {' — '}
                          <a href={p.privacyHref} target="_blank" rel="noopener" className="text-turquoise-text underline">
                            {tr(lang, 'privacyLink')}
                          </a>
                        </>
                      )}
                    </span>
                  </label>
                  {errors[f.key] && (
                    <p role="alert" className="ms-8 mt-1 text-xs font-bold text-danger">
                      {tr(lang, 'fixErrors')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        {Object.keys(errors).length > 0 && (
          <p role="alert" className="mt-4 rounded-md bg-[#FEE2E2] p-3 text-sm font-bold text-[#991B1B]">
            {tr(lang, 'fixErrors')}
          </p>
        )}
        {p.submitError && (
          <div role="alert" className="mt-4 rounded-md bg-[#FEE2E2] p-3 text-sm font-bold text-[#991B1B]">
            {p.submitError}
          </div>
        )}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
          {stepIdx > 0 ? (
            <button type="button" className="adz-btn adz-btn-outline" onClick={() => go(stepIdx - 1)}>
              <Arrow back /> {tr(lang, 'previous')}
            </button>
          ) : (
            <span />
          )}
          {!isReview ? (
            <button type="button" className="adz-btn adz-btn-primary" onClick={next}>
              {tr(lang, 'next')} <Arrow />
            </button>
          ) : (
            <button type="button" className="adz-btn adz-btn-accent h-12 px-8" onClick={submit} disabled={p.mode === 'preview' || p.submitting || uploading}>
              {p.submitting ? tr(lang, 'submitting') : tr(lang, 'submit')} {!p.submitting && <Arrow />}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

const setCache = new WeakMap<RefLists, ReturnType<typeof build>>();
function build(r: RefLists) {
  return {
    countries: new Set(r.countries.map((c) => c.code)),
    wilayas: new Set(r.wilayas.map((c) => c.code)),
    sectors: new Set(r.sectors.map((c) => c.code)),
    services: new Set(r.services.map((c) => c.code)),
  };
}
export function refSets(r: RefLists) {
  let s = setCache.get(r);
  if (!s) setCache.set(r, (s = build(r)));
  return s;
}
