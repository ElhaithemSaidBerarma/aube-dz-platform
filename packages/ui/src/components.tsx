import clsx from 'clsx';
import type { ReactNode } from 'react';
import { STATUS_LABELS, type SubmissionStatus } from '@aube/shared';

export type Lang = 'ar' | 'fr';

const STATUS_STYLE: Record<SubmissionStatus, string> = {
  NEW: 'bg-[#E9E8F4] text-[#2E2A7A]',
  UNDER_REVIEW: 'bg-[#E2DFFF] text-[#3F3C8C]',
  CONTACTED: 'bg-[#FEF3C7] text-[#92400E]',
  ACCEPTED: 'bg-[#DCFCE7] text-[#166534]',
  REJECTED: 'bg-[#FEE2E2] text-[#991B1B]',
  COMPLETED: 'bg-[#E3F7F2] text-[#007A63]',
  WITHDRAWN: 'bg-[#F1F5F9] text-[#475569]',
};

export function StatusBadge({ status, lang }: { status: SubmissionStatus; lang: Lang }) {
  return <span className={clsx('adz-chip whitespace-nowrap', STATUS_STYLE[status])}>{STATUS_LABELS[status][lang]}</span>;
}

export function Logo({ src, className, alt = 'AUBE DZ' }: { src: string; className?: string; alt?: string }) {
  return <img src={src} alt={alt} className={clsx('h-9 w-auto', className)} width={164} height={36} />;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx('adz-card', className)}>{children}</div>;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="loading"
      className={clsx('inline-block h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent', className)}
    />
  );
}

export function InternalTag({ lang }: { lang: Lang }) {
  return (
    <span className="adz-chip bg-indigo-soft text-indigo text-[11px]">
      {lang === 'ar' ? 'داخلي — فريق AUBE DZ فقط' : 'Interne — équipe AUBE DZ uniquement'}
    </span>
  );
}

/** dd/mm/yyyy in Africa/Algiers, Western digits (NFR-U2). */
export function formatDate(iso: string | Date | null | undefined, withTime = false): string {
  if (!iso) return '—';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const opts: Intl.DateTimeFormatOptions = { timeZone: 'Africa/Algiers', day: '2-digit', month: '2-digit', year: 'numeric' };
  if (withTime) Object.assign(opts, { hour: '2-digit', minute: '2-digit', hour12: false });
  return new Intl.DateTimeFormat('fr-FR', opts).format(d).replace(',', '');
}
