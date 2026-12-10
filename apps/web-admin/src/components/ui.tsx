import clsx from 'clsx';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { X, AlertTriangle, Inbox, Loader2 } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { ApiError } from '../lib/api';

/* ---------------------------------------------------------------- toasts */
type Toast = { id: number; kind: 'ok' | 'error'; text: string };
const ToastCtx = createContext<(kind: Toast['kind'], text: string) => void>(() => undefined);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, kind, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 end-5 z-[100] flex w-[360px] max-w-[90vw] flex-col gap-2" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={clsx('rounded-lg px-4 py-3 text-sm font-bold shadow-pop', t.kind === 'ok' ? 'bg-night text-white' : 'bg-[#FEE2E2] text-[#991B1B]')}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export function useToast() {
  const push = useContext(ToastCtx);
  const { lang, t } = useI18n();
  return {
    ok: (text?: string) => push('ok', text ?? t('تم الحفظ', 'Enregistré')),
    error: (e: unknown) => push('error', e instanceof ApiError ? e.message_(lang) : t('حدث خطأ غير متوقع.', 'Une erreur inattendue est survenue.')),
  };
}

/* ---------------------------------------------------------------- modal */
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-night/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={clsx('adz-card flex max-h-[90vh] w-full flex-col shadow-pop', wide ? 'max-w-3xl' : 'max-w-lg')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg">{title}</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate hover:bg-mist" aria-label="close">
            <X size={20} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- form fields */
export function Field({ label, children, hint, error, required }: { label: string; children: ReactNode; hint?: string; error?: string; required?: boolean }) {
  return (
    <label className="mb-4 block">
      <span className="adz-label">
        {label}
        {required && <span className="ms-1 text-danger">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-bold text-danger">{error}</span>}
    </label>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={clsx('whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold', value === t.id ? 'border-indigo text-indigo' : 'border-transparent text-slate hover:text-indigo')}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const { t } = useI18n();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-slate">
      <span>
        {t('المجموع', 'Total')}: <strong className="ltr text-night">{total}</strong>
      </span>
      <div className="flex items-center gap-2">
        <button className="adz-btn adz-btn-outline adz-btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t('السابق', 'Précédent')}
        </button>
        <span className="ltr">
          {page} / {pages}
        </span>
        <button className="adz-btn adz-btn-outline adz-btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          {t('التالي', 'Suivant')}
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- states (NFR-U4) */
export function Loading() {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-center gap-2 p-10 text-slate" role="status">
      <Loader2 className="animate-spin" size={20} /> {t('جاري التحميل…', 'Chargement…')}
    </div>
  );
}
export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const { lang, t } = useI18n();
  return (
    <div className="flex flex-col items-center gap-3 p-10 text-center" role="alert">
      <AlertTriangle className="text-danger" size={28} />
      <p className="font-bold text-night">{error instanceof ApiError ? error.message_(lang) : t('تعذر تحميل البيانات.', 'Impossible de charger les données.')}</p>
      {retry && (
        <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={retry}>
          {t('إعادة المحاولة', 'Réessayer')}
        </button>
      )}
    </div>
  );
}
export function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 p-10 text-center text-slate">
      <Inbox size={28} />
      <p>{text}</p>
    </div>
  );
}

export function PageHeader({ title, actions, children }: { title: string; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl">{title}</h1>
        {children && <div className="mt-1 text-sm text-slate">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Badge({ children, tone = 'indigo' }: { children: ReactNode; tone?: 'indigo' | 'green' | 'amber' | 'red' | 'grey' | 'turquoise' }) {
  const map = {
    indigo: 'bg-indigo-soft text-indigo',
    green: 'bg-[#DCFCE7] text-[#166534]',
    amber: 'bg-[#FEF3C7] text-[#92400E]',
    red: 'bg-[#FEE2E2] text-[#991B1B]',
    grey: 'bg-[#F1F5F9] text-[#475569]',
    turquoise: 'bg-turquoise-soft text-turquoise-text',
  };
  return <span className={clsx('adz-chip whitespace-nowrap', map[tone])}>{children}</span>;
}
