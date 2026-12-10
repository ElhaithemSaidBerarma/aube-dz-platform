import { useCallback, useEffect, useRef, useState } from 'react';
import { solveChallenge } from 'altcha-lib';
import type { Answers, FormDefinition } from '@aube/forms';
import { FormRenderer, tr, type Lang, type RefLists, type UploadItem } from '@aube/forms/react';
import { ERROR_MESSAGES } from '@aube/shared';

const API = '/api/v1/public';

interface FormPayload {
  categoryCode: string;
  formVersionId: string;
  definition: FormDefinition;
  flags: Record<string, boolean>;
}
interface Draft {
  sessionId: string;
  startedAt: number;
  formVersionId: string;
  answers: Answers;
  savedAt: number;
}

const uuid = () =>
  crypto.randomUUID
    ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));

const todayAlgiers = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw Object.assign(new Error(String(r.status)), { status: r.status });
  return r.json() as Promise<T>;
}

export function FormIsland({ categoryCode, lang }: { categoryCode: string; lang: Lang }) {
  const draftKey = `aube-form-draft:${categoryCode}`;
  const [form, setForm] = useState<FormPayload | null>(null);
  const [refs, setRefs] = useState<RefLists | null>(null);
  const [config, setConfig] = useState<{ privacyNotice: { id: string } | null; flags: { emailEnabled: boolean }; minFillSeconds: number } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [answers, setAnswers] = useState<Answers>({});
  const [uploads, setUploads] = useState<Record<string, UploadItem[]>>({});
  const [restored, setRestored] = useState(false);
  const [updatedNotice, setUpdatedNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<{ key: string; message: string }[] | undefined>();
  const [reference, setReference] = useState<string | null>(null);
  const session = useRef<{ id: string; startedAt: number }>({ id: uuid(), startedAt: Date.now() });
  const altcha = useRef<Promise<string> | null>(null);
  const hp = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const [f, countries, wilayas, sectors, services, cfg] = await Promise.all([
        getJson<FormPayload>(`${API}/forms/${categoryCode}`),
        getJson<RefLists['countries']>(`${API}/reference/countries`),
        getJson<RefLists['wilayas']>(`${API}/reference/wilayas`),
        getJson<RefLists['sectors']>(`${API}/reference/sectors`),
        getJson<RefLists['services']>(`${API}/reference/services`),
        getJson<{ privacyNotice: { id: string } | null; flags: { emailEnabled: boolean }; minFillSeconds: number }>(`${API}/config`),
      ]);
      setForm(f);
      setRefs({ countries, wilayas, sectors, services });
      setConfig(cfg);
      return f;
    } catch {
      setLoadError(true);
      return null;
    }
  }, [categoryCode]);

  // initial load + draft restore (FRM-14: browser only)
  useEffect(() => {
    void (async () => {
      const f = await load();
      if (!f) return;
      let initial: Answers = { preferred_language: lang.toUpperCase() };
      try {
        const raw = localStorage.getItem(draftKey);
        if (raw) {
          const d = JSON.parse(raw) as Draft;
          if (Date.now() - d.savedAt < 7 * 86400_000) {
            initial = d.answers;
            session.current = { id: d.sessionId, startedAt: d.startedAt };
            setRestored(true);
            if (d.formVersionId !== f.formVersionId) setUpdatedNotice(true);
          }
        }
      } catch {
        /* ignore */
      }
      const svc = new URLSearchParams(location.search).get('service');
      if (svc && f.definition.fields.some((x) => x.key === 'services')) {
        const cur = Array.isArray(initial.services) ? (initial.services as string[]) : [];
        if (!cur.includes(svc)) initial = { ...initial, services: [...cur, svc] };
      }
      setAnswers(initial);
    })();
  }, [load, draftKey, lang]);

  // autosave
  useEffect(() => {
    if (!form || reference) return;
    const t = setTimeout(() => {
      try {
        const d: Draft = { sessionId: session.current.id, startedAt: session.current.startedAt, formVersionId: form.formVersionId, answers, savedAt: Date.now() };
        localStorage.setItem(draftKey, JSON.stringify(d));
      } catch {
        /* storage full or disabled */
      }
    }, 600);
    return () => clearTimeout(t);
  }, [answers, form, draftKey, reference]);

  const startAltcha = () => {
    if (!altcha.current)
      altcha.current = (async () => {
        const ch = await getJson<{ algorithm: string; challenge: string; salt: string; signature: string; maxnumber?: number }>(`${API}/anti-spam/challenge`);
        const { promise } = solveChallenge(ch.challenge, ch.salt, ch.algorithm, ch.maxnumber);
        const sol = await promise;
        if (!sol) throw new Error('altcha');
        return btoa(JSON.stringify({ algorithm: ch.algorithm, challenge: ch.challenge, number: sol.number, salt: ch.salt, signature: ch.signature }));
      })();
    return altcha.current;
  };

  // ---------------------------------------------------------------- uploads
  const patchUpload = (slot: string, id: string, patch: Partial<UploadItem> | null) =>
    setUploads((u) => ({ ...u, [slot]: (u[slot] ?? []).flatMap((it) => (it.id !== id ? [it] : patch ? [{ ...it, ...patch }] : [])) }));

  const doUpload = (slot: string, item: UploadItem) => {
    const file = item.file!;
    if (file.size > 10 * 1024 * 1024 || !/\.(pdf|jpe?g|png)$/i.test(file.name)) {
      patchUpload(slot, item.id, { status: 'error', error: ERROR_MESSAGES.UPLOAD_REJECTED[lang] });
      return;
    }
    const fd = new FormData();
    fd.append('categoryCode', categoryCode);
    fd.append('uploadSlotKey', slot);
    fd.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API}/uploads`);
    xhr.setRequestHeader('X-Form-Session', session.current.id);
    xhr.upload.onprogress = (e) => e.lengthComputable && patchUpload(slot, item.id, { progress: Math.round((e.loaded / e.total) * 100) });
    xhr.onload = () => {
      if (xhr.status === 201) {
        const r = JSON.parse(xhr.responseText) as { uploadToken: string };
        patchUpload(slot, item.id, { status: 'done', progress: 100, token: r.uploadToken });
      } else {
        let code = 'UPLOAD_REJECTED';
        try {
          code = (JSON.parse(xhr.responseText) as { code: string }).code ?? code;
        } catch {
          /* */
        }
        patchUpload(slot, item.id, { status: 'error', error: (ERROR_MESSAGES[code] ?? ERROR_MESSAGES.UPLOAD_REJECTED)[lang] });
      }
    };
    xhr.onerror = () => patchUpload(slot, item.id, { status: 'error', error: tr(lang, 'uploadFailed') });
    xhr.send(fd);
  };

  const onUpload = (slot: string, file: File) => {
    const item: UploadItem = { id: uuid(), filename: file.name, size: file.size, status: 'uploading', progress: 0, file };
    setUploads((u) => ({ ...u, [slot]: [...(u[slot] ?? []), item] }));
    doUpload(slot, item);
  };
  const onRetryUpload = (slot: string, id: string) => {
    const it = uploads[slot]?.find((x) => x.id === id);
    if (!it) return;
    const fresh = { ...it, status: 'uploading' as const, progress: 0, error: undefined };
    patchUpload(slot, id, fresh);
    doUpload(slot, fresh); // a new upload token is issued
  };
  const onRemoveUpload = (slot: string, id: string) => {
    const it = uploads[slot]?.find((x) => x.id === id);
    patchUpload(slot, id, null);
    if (it?.token) void fetch(`${API}/uploads/${encodeURIComponent(it.token)}`, { method: 'DELETE', headers: { 'X-Form-Session': session.current.id } });
  };

  // ---------------------------------------------------------------- submit (FRM-10, FRM-13)
  const submit = async () => {
    if (!form || !config) return;
    setSubmitting(true);
    setSubmitError(null);
    setServerErrors(undefined);
    try {
      const solution = await startAltcha();
      const body = {
        categoryCode,
        formVersionId: form.formVersionId,
        language: lang.toUpperCase(),
        answers,
        uploadTokens: Object.entries(uploads).flatMap(([slotKey, items]) => items.filter((i) => i.status === 'done' && i.token).map((i) => ({ token: i.token!, slotKey }))),
        privacyNoticeVersionId: config.privacyNotice?.id ?? '',
        antiSpam: { altcha: solution, hp: hp.current?.value ?? '', elapsedSeconds: Math.round((Date.now() - session.current.startedAt) / 1000) },
      };
      for (let attempt = 0; attempt < 4; attempt++) {
        const r = await fetch(`${API}/submissions`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': session.current.id }, body: JSON.stringify(body) });
        if (r.status === 201 || r.status === 200) {
          const { reference: ref } = (await r.json()) as { reference: string };
          localStorage.removeItem(draftKey);
          setReference(ref);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        const p = (await r.json().catch(() => ({}))) as { code?: string; errors?: { key: string; message: string }[] };
        if (r.status === 409 && p.code === 'IDEMPOTENCY_IN_PROGRESS') {
          await new Promise((res) => setTimeout(res, 2000));
          continue;
        }
        if (p.code === 'FORM_VERSION_OUTDATED') {
          setUpdatedNotice(true);
          await load();
          setSubmitError(tr(lang, 'formUpdated'));
          return;
        }
        if (p.code === 'VALIDATION_FAILED' && p.errors) setServerErrors(p.errors);
        if (p.code === 'IDEMPOTENCY_KEY_REUSED') session.current = { id: uuid(), startedAt: session.current.startedAt };
        altcha.current = null; // challenges are single-use
        setSubmitError(
          p.code === 'RATE_LIMITED'
            ? tr(lang, 'rateLimited')
            : p.code === 'ANTI_SPAM_FAILED'
              ? tr(lang, 'tooFast')
              : p.code && ERROR_MESSAGES[p.code] && p.code !== 'VALIDATION_FAILED'
                ? `${ERROR_MESSAGES[p.code][lang]} ${tr(lang, 'submitError')}`
                : tr(lang, 'submitError'),
        );
        return;
      }
      setSubmitError(tr(lang, 'submitError'));
    } catch {
      altcha.current = null;
      setSubmitError(tr(lang, 'submitError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError)
    return (
      <div className="adz-card p-8 text-center" role="alert">
        <p className="font-bold text-danger">{tr(lang, 'loadError')}</p>
      </div>
    );
  if (!form || !refs) return <div className="adz-card p-8 text-center text-slate">…</div>;

  if (reference)
    return (
      <div className="adz-card overflow-hidden" role="status">
        <div className="bg-night px-6 py-10 text-center text-white md:px-10">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-turquoise text-2xl text-night">✓</div>
          <h1 className="text-2xl text-white md:text-3xl">{tr(lang, 'thanksTitle')}</h1>
          <p className="mt-4 text-sm text-lilac">{tr(lang, 'yourRef')}</p>
          <p className="ltr mt-1 text-3xl font-extrabold tracking-wide text-turquoise">{reference}</p>
          <p className="mx-auto mt-4 max-w-md text-sm text-white/80">{tr(lang, 'keepRef')}</p>
        </div>
        <div className="p-6 md:p-10">
          <p className="mb-6 leading-7 text-night">{lang === 'ar' ? form.definition.confirmationMessage.ar : form.definition.confirmationMessage.fr}</p>
          <h2 className="mb-3 text-lg">{tr(lang, 'nextSteps')}</h2>
          <ol className="space-y-2 text-sm text-slate">
            {(['next1', 'next2', 'next3'] as const).map((k, i) => (
              <li key={k} className="flex items-center gap-3">
                <span className="ltr grid h-7 w-7 place-items-center rounded-full bg-indigo-soft text-xs font-extrabold text-indigo">{i + 1}</span>
                {tr(lang, k)}
              </li>
            ))}
          </ol>
          {config?.flags.emailEnabled && <p className="mt-4 text-sm text-slate">{tr(lang, 'emailSent')}</p>}
          <a href={`/${lang}/`} className="adz-btn adz-btn-primary mt-8">
            {tr(lang, 'backHome')}
          </a>
        </div>
      </div>
    );

  return (
    <div onFocusCapture={() => void startAltcha().catch(() => (altcha.current = null))}>
      <div className="adz-hp" aria-hidden="true">
        <label>
          Website
          <input ref={hp} type="text" name="hp_website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <FormRenderer
        definition={form.definition}
        lang={lang}
        refs={refs}
        flags={form.flags}
        answers={answers}
        onChange={setAnswers}
        uploads={uploads}
        onUpload={onUpload}
        onRemoveUpload={onRemoveUpload}
        onRetryUpload={onRetryUpload}
        mode="live"
        privacyHref={`/${lang}/privacy/`}
        onSubmit={submit}
        submitting={submitting}
        submitError={submitError}
        serverErrors={serverErrors}
        today={todayAlgiers()}
        notice={
          <>
            {updatedNotice && <p className="mb-4 rounded-md bg-[#FEF3C7] p-3 text-sm font-bold text-[#92400E]">{tr(lang, 'formUpdated')}</p>}
            {restored && (
              <p className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md bg-turquoise-soft p-3 text-sm text-turquoise-text">
                {tr(lang, 'draftRestored')}
                <button
                  type="button"
                  className="font-bold underline"
                  onClick={() => {
                    localStorage.removeItem(draftKey);
                    session.current = { id: uuid(), startedAt: Date.now() };
                    setAnswers({ preferred_language: lang.toUpperCase() });
                    setRestored(false);
                  }}
                >
                  {tr(lang, 'clearDraft')}
                </button>
              </p>
            )}
          </>
        }
      />
    </div>
  );
}
