import clsx from 'clsx';
import type { ComponentType, ReactNode } from 'react';
import { Icon } from '@aube/ui';
import { RichTextView } from './richtext';
import { formHref, pick, resolveLink, t, useSite, whatsappHref, type LinkValue } from './context';

/* ------------------------------------------------------------------ helpers */

function Arrow({ className }: { className?: string }) {
  // "next" arrow: points left in RTL, right in LTR
  return (
    <svg className={clsx('adz-flip-rtl', className)} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function SectionHead({ eyebrow, title, subtitle, center, light }: { eyebrow?: string; title?: string; subtitle?: string; center?: boolean; light?: boolean }) {
  if (!eyebrow && !title && !subtitle) return null;
  return (
    <div className={clsx('mb-10 max-w-3xl', center && 'mx-auto text-center')}>
      {eyebrow && <p className={clsx('adz-eyebrow mb-2', light && 'text-turquoise-light')}>{eyebrow}</p>}
      {title && <h2 className={clsx('text-2xl md:text-3xl', light && 'text-white')}>{title}</h2>}
      {subtitle && <p className={clsx('mt-3 text-base leading-7', light ? 'text-lilac' : 'text-slate')}>{subtitle}</p>}
    </div>
  );
}

function CtaLink({ link, variant, withArrow }: { link: LinkValue | undefined; variant: 'accent' | 'primary' | 'outline' | 'ghost-light'; withArrow?: boolean }) {
  const site = useSite();
  const href = resolveLink(site, link);
  if (!href || !link?.label) return null;
  const ext = href.startsWith('https://');
  return (
    <a href={href} className={clsx('adz-btn', `adz-btn-${variant}`, 'h-12 px-6')} {...(ext ? { rel: 'noopener noreferrer', target: '_blank' } : {})}>
      {link.label}
      {withArrow && <Arrow />}
    </a>
  );
}

function MediaImg({ id, className, eager }: { id?: string; className?: string; eager?: boolean }) {
  const site = useSite();
  const m = id ? site.media[id] : undefined;
  if (!m) return null;
  return (
    <img
      src={m.url}
      width={m.width}
      height={m.height}
      alt={site.lang === 'ar' ? m.altAr : m.altFr}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={className}
    />
  );
}

const BG: Record<string, string> = {
  indigo: 'bg-indigo text-white',
  night: 'bg-night text-white',
  mist: 'bg-mist',
  white: 'bg-white',
  soft: 'bg-turquoise-soft',
};

/* ------------------------------------------------------------------ Page header (night band of inner pages) */

export interface PageHeaderProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  primary: LinkValue;
}

export function PageHeader(p: PageHeaderProps) {
  return (
    <section className="relative overflow-hidden bg-night text-white">
      <div aria-hidden="true" className="pointer-events-none absolute -top-20 end-[-80px] h-[420px] w-[180px] rotate-[33deg] bg-indigo/60" />
      <div className="adz-container relative py-12 md:py-16">
        {p.eyebrow && <p className="mb-3 text-xs font-bold text-turquoise">{p.eyebrow}</p>}
        <h1 className="max-w-4xl text-2xl leading-[1.3] text-white md:text-3xl">{p.title}</h1>
        {p.subtitle && <p className="mt-4 max-w-3xl text-base leading-8 text-white/85">{p.subtitle}</p>}
        {p.primary?.kind && p.primary.kind !== 'none' && (
          <div className="mt-6">
            <CtaLink link={p.primary} variant="accent" withArrow />
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Hero */

export interface HeroProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  primary: LinkValue;
  secondary: LinkValue;
  imageId: string;
  showPhoneMockup: boolean;
  background: 'indigo' | 'night' | 'mist';
}

function DossierMockup() {
  const { lang } = useSite();
  return (
    <div className="relative mx-auto w-full max-w-[300px] rounded-[28px] border-[6px] border-white/90 bg-white p-4 shadow-pop">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <span className="ltr text-xs font-bold text-turquoise-text">AUBE-2026-XXXXXX</span>
        <span className="text-xs font-extrabold text-indigo">AUBE DZ</span>
      </div>
      <div className="mt-3 rounded-lg bg-mist p-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate">{t(lang, 'حالة الملف', 'État du dossier')}</span>
          <span className="adz-chip bg-[#E2DFFF] text-[#3F3C8C] text-[10px]">{t(lang, 'قيد الدراسة', "En cours d'étude")}</span>
        </div>
        <p className="mt-2 text-sm font-extrabold text-indigo">{t(lang, 'إنشاء مؤسسة + توطين', 'Création + domiciliation')}</p>
      </div>
      <ul className="mt-3 space-y-2 text-xs text-slate">
        {[
          t(lang, 'تم استلام الطلب والوثائق', 'Demande et documents reçus'),
          t(lang, 'مراجعة أولية من الفريق', "Première revue par l'équipe"),
          t(lang, 'التواصل عبر واتساب', 'Échange par WhatsApp'),
        ].map((s, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className={clsx('h-5 w-5 rounded-full grid place-items-center text-[10px] font-bold', i === 0 ? 'bg-turquoise-soft text-turquoise-text' : 'bg-indigo-soft text-indigo')}>{i === 0 ? '✓' : i + 1}</span>
            {s}
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-xs font-bold text-turquoise-text">
        <Icon name="check" size={16} /> {t(lang, 'محاور واحد لملفك', 'Un seul interlocuteur')}
      </p>
    </div>
  );
}

export function Hero(p: HeroProps) {
  const dark = p.background !== 'mist';
  return (
    <section className={clsx('relative overflow-hidden', BG[p.background] ?? BG.night)}>
      {dark && <div aria-hidden="true" className="pointer-events-none absolute -top-24 start-[-120px] h-[520px] w-[300px] rotate-[33deg] bg-indigo/70" />}
      <div className="adz-container relative grid items-center gap-10 py-16 md:grid-cols-[1.2fr_1fr] md:py-24">
        <div>
          {p.eyebrow && <span className={clsx('adz-chip adz-tilt mb-5', dark ? 'bg-indigo text-turquoise-light' : 'bg-turquoise-soft text-turquoise-text')}>{p.eyebrow}</span>}
          <h1 className={clsx('text-2xl leading-[1.25] md:text-4xl', dark ? 'text-white' : 'text-indigo')}>{p.title}</h1>
          {p.subtitle && <p className={clsx('mt-5 max-w-xl text-base leading-8 md:text-lg', dark ? 'text-white/85' : 'text-slate')}>{p.subtitle}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <CtaLink link={p.primary} variant="accent" withArrow />
            <CtaLink link={p.secondary} variant={dark ? 'ghost-light' : 'outline'} />
          </div>
        </div>
        <div className="hidden md:block">
          {p.imageId ? <MediaImg id={p.imageId} eager className="mx-auto max-h-[420px] w-auto rounded-lg object-cover shadow-pop" /> : p.showPhoneMockup ? <DossierMockup /> : null}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Rich text */

export interface RichTextProps {
  source: string;
  width: 'narrow' | 'wide';
  variant: 'plain' | 'callout';
  background: 'white' | 'mist';
}

export function RichText(p: RichTextProps) {
  return (
    <section className={clsx(BG[p.background] ?? BG.mist, 'py-10 md:py-14')}>
      <div className={clsx('adz-container', p.width === 'narrow' && 'max-w-3xl')}>
        {p.variant === 'callout' ? (
          <div className="flex gap-3 rounded-lg border border-turquoise/40 bg-turquoise-soft p-5">
            <Icon name="shield" className="mt-1 shrink-0 text-turquoise-text" />
            <RichTextView source={p.source} className="adz-prose adz-prose-sm" />
          </div>
        ) : (
          <RichTextView source={p.source} />
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Services grid */

export interface ServicesGridProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  layout: 'cards3' | 'detailed2';
  services: { code: string; points?: string }[];
  showRequestButton: boolean;
  background: 'white' | 'mist';
}

function CheckIcon() {
  return (
    <svg className="mt-0.5 shrink-0 text-turquoise-text" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </svg>
  );
}

export function ServicesGrid(p: ServicesGridProps) {
  const site = useSite();
  const chosen = p.services?.length ? p.services.map((s) => site.services.find((x) => x.code === s.code)).filter(Boolean) : site.services;
  const other = site.lang === 'ar' ? 'fr' : 'ar';
  if (p.layout === 'detailed2') {
    const pointsOf = (code: string) =>
      (p.services?.find((s) => s.code === code)?.points ?? '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
    return (
      <section className={clsx(BG[p.background] ?? BG.mist, 'py-14 md:py-16')} id="services">
        <div className="adz-container">
          <SectionHead eyebrow={p.eyebrow} title={p.title} subtitle={p.subtitle} />
          <div className="grid gap-5 md:grid-cols-2">
            {chosen.map((s) => (
              <article key={s!.code} className="adz-card flex flex-col p-6">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-turquoise-soft text-turquoise-text">
                    <Icon name={s!.icon} size={20} />
                  </span>
                  <div>
                    <h3 className="text-lg">{pick(site.lang, s!)}</h3>
                    <p className="text-xs font-bold text-turquoise-text" lang={other}>
                      {other === 'fr' ? s!.nameFr : s!.nameAr}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-7 text-slate">{site.lang === 'ar' ? s!.descriptionAr : s!.descriptionFr}</p>
                {pointsOf(s!.code).length > 0 && (
                  <ul className="mt-3 space-y-2 text-sm text-night">
                    {pointsOf(s!.code).map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckIcon />
                        {pt}
                      </li>
                    ))}
                  </ul>
                )}
                {site.flags.showPrices && s!.priceDzd && <p className="mt-3 text-sm font-bold text-indigo ltr">{s!.priceDzd} DZD</p>}
                <div className="flex-1" />
                {p.showRequestButton && (
                  <div className="mt-6">
                    <a href={formHref(site.lang, 'SERVICE_REQUEST') + `?service=${s!.code}`} className="adz-btn adz-btn-primary">
                      {t(site.lang, 'اطلب هذه الخدمة', 'Demander ce service')}
                      <Arrow />
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className={clsx(BG[p.background] ?? BG.mist, 'py-16 md:py-20')} id="services">
      <div className="adz-container">
        <SectionHead eyebrow={p.eyebrow} title={p.title} subtitle={p.subtitle} />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {chosen.map((s) => (
            <article key={s!.code} className="adz-card flex flex-col p-6 transition-shadow hover:shadow-pop">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-turquoise-soft text-turquoise-text">
                  <Icon name={s!.icon} size={20} />
                </span>
                <div>
                  <h3 className="text-lg">{pick(site.lang, s!)}</h3>
                  <p className="text-xs font-bold text-turquoise-text" lang={other}>
                    {other === 'fr' ? s!.nameFr : s!.nameAr}
                  </p>
                </div>
              </div>
              <p className="mt-4 flex-1 text-sm leading-7 text-slate">{site.lang === 'ar' ? s!.descriptionAr : s!.descriptionFr}</p>
              {site.flags.showPrices && s!.priceDzd && <p className="mt-3 text-sm font-bold text-indigo ltr">{s!.priceDzd} DZD</p>}
              {p.showRequestButton && (
                <a href={formHref(site.lang, 'SERVICE_REQUEST') + `?service=${s!.code}`} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-turquoise-text hover:underline">
                  {t(site.lang, 'اطلب هذه الخدمة', 'Demander ce service')}
                  <Arrow />
                </a>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Feature / values cards */

export interface FeatureCardsProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  columns: '2' | '3' | '4' | '5';
  items: { icon: string; title: string; subtitle: string; text: string }[];
  background: 'white' | 'mist';
}

const COLS: Record<string, string> = {
  '2': 'sm:grid-cols-2',
  '3': 'sm:grid-cols-2 lg:grid-cols-3',
  '4': 'sm:grid-cols-2 lg:grid-cols-4',
  '5': 'sm:grid-cols-2 lg:grid-cols-5',
};

export function FeatureCards(p: FeatureCardsProps) {
  return (
    <section className={clsx(BG[p.background] ?? BG.white, 'py-16 md:py-20')}>
      <div className="adz-container">
        <SectionHead eyebrow={p.eyebrow} title={p.title} subtitle={p.subtitle} />
        <div className={clsx('grid gap-4', COLS[p.columns] ?? COLS['4'])}>
          {(p.items ?? []).map((it, i) => (
            <div key={i} className="adz-card p-5">
              {it.icon && (
                <span className="mb-3 grid h-9 w-9 place-items-center rounded-md bg-indigo-soft text-indigo">
                  <Icon name={it.icon} size={18} />
                </span>
              )}
              <h3 className="text-lg">{it.title}</h3>
              {it.subtitle && <p className="text-xs font-bold text-turquoise-text">{it.subtitle}</p>}
              {it.text && <p className="mt-2 text-sm leading-6 text-slate">{it.text}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Join cards (categories) */

export interface JoinCardsProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  layout: 'grid4' | 'detailed2';
  details: { code: string; duration: string; who: string; needs: string }[];
  background: 'white' | 'mist';
}

export function JoinCards(p: JoinCardsProps) {
  const site = useSite();
  if (p.layout === 'detailed2') {
    return (
      <section className={clsx(BG[p.background] ?? BG.mist, 'py-14 md:py-16')} id="join">
        <div className="adz-container">
          <SectionHead eyebrow={p.eyebrow} title={p.title} subtitle={p.subtitle} />
          <div className="grid gap-5 md:grid-cols-2">
            {site.categories.map((c, i) => {
              const d = p.details?.find((x) => x.code === c.code);
              const tone = i % 2 === 0 ? 'turquoise' : 'indigo';
              return (
                <article key={c.code} className="adz-card flex flex-col p-6">
                  <div className="flex items-start justify-between gap-3">
                    <span className={clsx('grid h-11 w-11 place-items-center rounded-md', tone === 'turquoise' ? 'bg-turquoise-soft text-turquoise-text' : 'bg-indigo-soft text-indigo')}>
                      <Icon name={c.icon} size={22} />
                    </span>
                    {d?.duration && (
                      <span className={clsx('adz-chip text-[11px]', tone === 'turquoise' ? 'bg-turquoise-soft text-turquoise-text' : 'bg-indigo-soft text-indigo')}>
                        {t(site.lang, 'المدة التقريبية', 'Durée estimée')}: {d.duration}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-4 text-xl">{pick(site.lang, c)}</h3>
                  {d?.who ? (
                    <p className="mt-3 text-sm leading-7 text-slate">
                      <strong className="text-night">{t(site.lang, 'لمن هذه الفئة؟', 'Pour qui ?')}</strong> {d.who}
                    </p>
                  ) : (
                    <p className="mt-3 text-sm leading-7 text-slate">{site.lang === 'ar' ? c.descriptionAr : c.descriptionFr}</p>
                  )}
                  {d?.needs && (
                    <p className="mt-2 text-sm leading-7 text-slate">
                      <strong className="text-night">{t(site.lang, 'ما ستحتاجه:', 'Ce qu’il vous faut :')}</strong> {d.needs}
                    </p>
                  )}
                  <div className="flex-1" />
                  <div className="mt-6">
                    <a href={formHref(site.lang, c.code)} className="adz-btn adz-btn-primary">
                      {t(site.lang, 'متابعة', 'Continuer')}
                      <Arrow />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className={clsx(BG[p.background] ?? BG.white, 'py-16 md:py-20')} id="join">
      <div className="adz-container">
        <SectionHead eyebrow={p.eyebrow} title={p.title} subtitle={p.subtitle} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {site.categories.map((c) => (
            <a key={c.code} href={formHref(site.lang, c.code)} className="adz-card group flex flex-col p-5 transition-shadow hover:shadow-pop">
              <span className="mb-3 text-indigo">
                <Icon name={c.icon} size={24} />
              </span>
              <h3 className="text-lg">{pick(site.lang, c)}</h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-slate">{site.lang === 'ar' ? c.descriptionAr : c.descriptionFr}</p>
              <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-turquoise-text group-hover:underline">
                {t(site.lang, 'ابدأ الطلب', 'Commencer')}
                <Arrow />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Process steps */

export interface ProcessStepsProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  layout: 'cards' | 'timeline';
  steps: { title: string; text: string; duration?: string; client?: string; aube?: string }[];
  highlightLast: boolean;
  background: 'white' | 'mist';
}

export function ProcessSteps(p: ProcessStepsProps) {
  const steps = (p.steps ?? []).slice(0, 7);
  const site = useSite();
  if (p.layout === 'timeline') {
    return (
      <section className={clsx(BG[p.background] ?? BG.mist, 'py-14 md:py-16')} id="how">
        <div className="adz-container max-w-5xl">
          <SectionHead eyebrow={p.eyebrow} title={p.title} subtitle={p.subtitle} />
          <ol className="space-y-5">
            {steps.map((s, i) => {
              const hl = p.highlightLast && i === steps.length - 1;
              return (
                <li key={i} className={clsx('grid items-center gap-5 rounded-[14px] border p-5 md:grid-cols-[minmax(200px,1fr)_1.3fr_1.3fr]', hl ? 'border-indigo bg-indigo text-white shadow-pop' : 'adz-card')}>
                  <div className="flex items-center gap-4">
                    <span className={clsx('ltr grid h-12 w-12 shrink-0 place-items-center rounded-full text-base font-extrabold', hl ? 'bg-turquoise text-night' : 'bg-indigo text-white')}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <h3 className={clsx('text-lg', hl && 'text-white')}>{s.title}</h3>
                      {s.duration && <p className={clsx('mt-1 text-xs font-bold', hl ? 'text-turquoise-light' : 'text-turquoise-text')}>{s.duration}</p>}
                    </div>
                  </div>
                  <div className={clsx('rounded-lg p-4', hl ? 'bg-night' : 'bg-mist')}>
                    <p className={clsx('text-xs font-bold', hl ? 'text-lilac' : 'text-slate')}>{t(site.lang, 'ما يقدمه العميل', 'Ce que vous fournissez')}</p>
                    <p className={clsx('mt-1 text-sm leading-6', hl ? 'font-bold text-white' : 'text-night')}>{s.client || s.text}</p>
                  </div>
                  <div className={clsx('rounded-lg p-4', hl ? 'bg-night' : 'bg-turquoise-soft')}>
                    <p className={clsx('text-xs font-bold', hl ? 'text-turquoise' : 'text-turquoise-text')}>{t(site.lang, 'ما تقوم به AUBE DZ', 'Ce que fait AUBE DZ')}</p>
                    <p className={clsx('mt-1 text-sm leading-6', hl ? 'font-bold text-white' : 'text-night')}>{s.aube}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
    );
  }
  return (
    <section className={clsx(BG[p.background] ?? BG.mist, 'py-16 md:py-20')} id="how">
      <div className="adz-container">
        <SectionHead eyebrow={p.eyebrow} title={p.title} subtitle={p.subtitle} />
        <ol className={clsx('grid gap-4 sm:grid-cols-2', steps.length >= 5 ? 'lg:grid-cols-5' : steps.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
          {steps.map((s, i) => {
            const hl = p.highlightLast && i === steps.length - 1;
            return (
              <li key={i} className={clsx('rounded-lg border p-5', hl ? 'border-indigo bg-indigo text-white shadow-pop' : 'adz-card')}>
                <span className={clsx('ltr text-xs font-extrabold', hl ? 'text-turquoise-light' : 'text-turquoise-text')}>{String(i + 1).padStart(2, '0')}</span>
                <h3 className={clsx('mt-3 text-lg', hl && 'text-white')}>{s.title}</h3>
                <p className={clsx('mt-2 text-sm leading-6', hl ? 'text-white/80' : 'text-slate')}>{s.text}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Image + text */

export interface ImageTextProps {
  eyebrow: string;
  title: string;
  text: string;
  imageId: string;
  side: 'start' | 'end';
  showContacts: boolean;
  background: 'white' | 'mist';
}

export function ImageText(p: ImageTextProps) {
  const site = useSite();
  const c = site.settings.contacts;
  return (
    <section className={clsx(BG[p.background] ?? BG.white, 'py-16 md:py-20')}>
      <div className={clsx('adz-container grid items-center gap-10 md:grid-cols-2')}>
        <div className={clsx(p.side === 'end' ? 'md:order-1' : 'md:order-2')}>
          {p.eyebrow && <p className="adz-eyebrow mb-2">{p.eyebrow}</p>}
          {p.title && <h2 className="text-2xl md:text-3xl">{p.title}</h2>}
          <RichTextView source={p.text} className="adz-prose mt-4" />
          {p.showContacts && (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <a href={`tel:${c.phoneDz.replace(/\s/g, '')}`} className="adz-card p-4">
                <span className="block text-xs text-slate">{t(site.lang, 'مكتب الجزائر (حسين داي)', 'Bureau Alger (Hussein Dey)')}</span>
                <span className="ltr mt-1 block text-lg font-extrabold text-indigo">{c.phoneDz}</span>
              </a>
              <a href={`tel:${c.phoneFr.replace(/\s/g, '')}`} className="adz-card p-4">
                <span className="block text-xs text-slate">{t(site.lang, 'التواصل من فرنسا', 'Depuis la France')}</span>
                <span className="ltr mt-1 block text-lg font-extrabold text-indigo">{c.phoneFr}</span>
              </a>
            </div>
          )}
        </div>
        <div className={clsx(p.side === 'end' ? 'md:order-2' : 'md:order-1')}>
          {p.imageId ? (
            <MediaImg id={p.imageId} className="w-full rounded-lg object-cover shadow-card" />
          ) : (
            <div aria-hidden="true" className="relative aspect-[4/3] overflow-hidden rounded-lg bg-indigo">
              <div className="absolute -end-10 top-0 h-full w-1/2 skew-x-[-33deg] bg-turquoise/80" />
              <div className="absolute bottom-6 start-6 text-3xl font-extrabold text-white">AUBE DZ</div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ CTA band */

export interface CtaBandProps {
  title: string;
  text: string;
  primary: LinkValue;
  secondary: LinkValue;
  variant: 'indigo' | 'night' | 'soft' | 'strip';
}

export function CtaBand(p: CtaBandProps) {
  if (p.variant === 'strip') {
    return (
      <section className="bg-indigo text-white">
        <div className="adz-container flex flex-col gap-2 py-5 md:flex-row md:items-center md:justify-between">
          <p className="flex items-center gap-2 text-base font-extrabold">
            <Icon name="check" className="text-turquoise" /> {p.title}
          </p>
          {p.text && <p className="text-sm text-white/75">{p.text}</p>}
        </div>
      </section>
    );
  }
  const dark = p.variant !== 'soft';
  return (
    <section className={clsx(BG[p.variant] ?? BG.indigo, 'py-16')}>
      <div className="adz-container text-center">
        <h2 className={clsx('text-2xl md:text-3xl', dark && 'text-white')}>{p.title}</h2>
        {p.text && <p className={clsx('mx-auto mt-4 max-w-2xl leading-8', dark ? 'text-white/80' : 'text-slate')}>{p.text}</p>}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <CtaLink link={p.primary} variant="accent" withArrow />
          <CtaLink link={p.secondary} variant={dark ? 'ghost-light' : 'outline'} />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Form embed */

export interface FormEmbedProps {
  categoryCode: string;
}

/** Placeholder for the live form island (D-58): the island fetches the published definition. */
export function FormEmbed(p: FormEmbedProps) {
  const site = useSite();
  if (site.isEditing)
    return (
      <section className="bg-mist py-10">
        <div className="adz-container">
          <div className="adz-card border-dashed p-8 text-center text-slate">
            {t(site.lang, 'سيظهر هنا النموذج المنشور:', 'Le formulaire publié apparaîtra ici :')} <strong className="ltr">{p.categoryCode}</strong>
          </div>
        </div>
      </section>
    );
  return (
    <section className="bg-mist py-10">
      <div className="adz-container max-w-4xl">
        <div data-aube-form={p.categoryCode} data-lang={site.lang}>
          <noscript>{t(site.lang, 'يتطلب هذا النموذج تفعيل JavaScript.', 'Ce formulaire nécessite JavaScript.')}</noscript>
          <div className="adz-card p-8 text-center text-slate">{t(site.lang, 'جاري تحميل النموذج…', 'Chargement du formulaire…')}</div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ FAQ */

export interface FaqAccordionProps {
  eyebrow: string;
  title: string;
  items: { question: string; answer: string }[];
  background: 'white' | 'mist';
}

export function FaqAccordion(p: FaqAccordionProps) {
  return (
    <section className={clsx(BG[p.background] ?? BG.white, 'py-16 md:py-20')}>
      <div className="adz-container max-w-3xl">
        <SectionHead eyebrow={p.eyebrow} title={p.title} center />
        <div className="space-y-3">
          {(p.items ?? []).map((it, i) => (
            <details key={i} className="adz-card group p-0" {...(i === 0 ? { open: true } : {})}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-bold text-indigo">
                {it.question}
                <span className="text-turquoise-text transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
              </summary>
              <div className="px-5 pb-5">
                <RichTextView source={it.answer} className="adz-prose adz-prose-sm text-slate" />
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Contact cards */

export interface ContactCardsProps {
  eyebrow: string;
  title: string;
  layout: 'simple' | 'office';
  whatsappNote: string;
  phoneFrNote: string;
  officeEyebrow: string;
  officeTitle: string;
  hoursTitle: string;
  hours: string;
  mapTitle: string;
  mapLink: LinkValue;
  background: 'white' | 'mist';
}

export function ContactCards(p: ContactCardsProps) {
  const site = useSite();
  const c = site.settings.contacts;
  if (p.layout === 'office') {
    const address = site.lang === 'ar' ? c.addressAr : c.addressFr;
    const mapHref = resolveLink(site, p.mapLink);
    const card = (icon: string, title: string, value: string, note: string, href: string, ext = false, green = false) => (
      <a href={href} className="adz-card block p-6 transition-shadow hover:shadow-pop" {...(ext ? { rel: 'noopener noreferrer', target: '_blank' } : {})}>
        <span className={green ? 'text-turquoise-text' : 'text-indigo'}>
          <Icon name={icon} size={24} />
        </span>
        <h3 className="mt-3 text-lg">{title}</h3>
        <p className={clsx('ltr mt-2 text-start text-xl font-extrabold', green ? 'text-turquoise-text' : 'text-indigo')}>{value}</p>
        {note && <p className="mt-2 text-sm text-slate">{note}</p>}
      </a>
    );
    return (
      <section className={clsx(BG[p.background] ?? BG.mist, 'py-14 md:py-16')}>
        <div className="adz-container">
          <SectionHead eyebrow={p.eyebrow} title={p.title} />
          <div className="grid gap-5 md:grid-cols-3">
            {card('chat', t(site.lang, 'واتساب الجزائر', 'WhatsApp Algérie'), c.phoneDz, p.whatsappNote, whatsappHref(c.whatsapp), true)}
            {card('phone', t(site.lang, 'هاتف فرنسا (الجالية)', 'Téléphone France (diaspora)'), c.phoneFr, p.phoneFrNote, `tel:${c.phoneFr.replace(/\s/g, '')}`)}
            {card('mail', t(site.lang, 'البريد الإلكتروني', 'E-mail'), c.email, `Instagram / TikTok: ${c.instagram}`, `mailto:${c.email}`, false, true)}
          </div>
          <div className="mt-6 grid gap-5 md:grid-cols-[1fr_1.4fr]">
            <div className="adz-card p-6">
              {p.officeEyebrow && <p className="adz-eyebrow mb-2">{p.officeEyebrow}</p>}
              <h3 className="text-xl">{p.officeTitle || t(site.lang, 'مكتب حسين داي، الجزائر', 'Bureau de Hussein Dey, Alger')}</h3>
              <p className="mt-3 leading-7 text-night">{address}</p>
              {p.hours && (
                <div className="mt-4 rounded-lg bg-mist p-4">
                  {p.hoursTitle && <p className="mb-2 text-sm font-bold text-night">{p.hoursTitle}</p>}
                  <ul className="space-y-1 text-sm text-slate">
                    {p.hours
                      .split('\n')
                      .filter((l) => l.trim())
                      .map((l, i) => (
                        <li key={i}>{l}</li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="flex flex-col items-center justify-center rounded-[14px] border border-line bg-indigo-soft p-8 text-center">
              <span className="text-indigo">
                <Icon name="map-pin" size={32} />
              </span>
              <p className="mt-3 text-lg font-extrabold text-indigo">{p.mapTitle || t(site.lang, 'خريطة المكتب — حسين داي', 'Plan d’accès — Hussein Dey')}</p>
              <p className="mt-2 text-sm text-slate">{c.addressFr}</p>
              {mapHref && (
                <a href={mapHref} target="_blank" rel="noopener noreferrer" className="adz-btn adz-btn-outline mt-5">
                  {p.mapLink.label || t(site.lang, 'فتح الخريطة', 'Ouvrir la carte')}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }
  const items: { icon: string; label: string; value: ReactNode; href?: string }[] = [
    { icon: 'map-pin', label: t(site.lang, 'العنوان', 'Adresse'), value: site.lang === 'ar' ? c.addressAr : c.addressFr },
    { icon: 'chat', label: t(site.lang, 'واتساب / هاتف (الجزائر)', 'WhatsApp / Téléphone (Algérie)'), value: <span className="ltr">{c.phoneDz}</span>, href: whatsappHref(c.whatsapp) },
    { icon: 'phone', label: t(site.lang, 'الهاتف (فرنسا)', 'Téléphone (France)'), value: <span className="ltr">{c.phoneFr}</span>, href: `tel:${c.phoneFr.replace(/\s/g, '')}` },
    { icon: 'mail', label: t(site.lang, 'البريد الإلكتروني', 'E-mail'), value: <span className="ltr">{c.email}</span>, href: `mailto:${c.email}` },
    { icon: 'globe', label: 'Instagram / TikTok', value: <span className="ltr">{c.instagram}</span> },
  ];
  return (
    <section className={clsx(BG[p.background] ?? BG.mist, 'py-16')}>
      <div className="adz-container">
        <SectionHead eyebrow={p.eyebrow} title={p.title} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it, i) => {
            const inner = (
              <>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-turquoise-soft text-turquoise-text">
                  <Icon name={it.icon} />
                </span>
                <span>
                  <span className="block text-xs text-slate">{it.label}</span>
                  <span className="mt-1 block font-bold text-indigo">{it.value}</span>
                </span>
              </>
            );
            return it.href ? (
              <a key={i} href={it.href} className="adz-card flex items-start gap-3 p-5 hover:shadow-pop" {...(it.href.startsWith('https') ? { rel: 'noopener noreferrer', target: '_blank' } : {})}>
                {inner}
              </a>
            ) : (
              <div key={i} className="adz-card flex items-start gap-3 p-5">
                {inner}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Stats */

export interface StatsBandProps {
  items: { value: string; label: string }[];
}

export function StatsBand(p: StatsBandProps) {
  return (
    <section className="bg-night py-12 text-white">
      <div className="adz-container grid grid-cols-2 gap-6 md:grid-cols-4">
        {(p.items ?? []).slice(0, 4).map((s, i) => (
          <div key={i} className="text-center">
            <div className="ltr text-3xl font-extrabold text-turquoise">{s.value}</div>
            <div className="mt-1 text-sm text-lilac">{s.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Testimonials */

export interface TestimonialsProps {
  title: string;
  items: { quote: string; name: string; role: string; imageId: string }[];
}

export function Testimonials(p: TestimonialsProps) {
  return (
    <section className="bg-white py-16">
      <div className="adz-container">
        <SectionHead title={p.title} />
        <div className="grid gap-4 md:grid-cols-3">
          {(p.items ?? []).map((it, i) => (
            <figure key={i} className="adz-card p-6">
              <blockquote className="leading-7 text-night">“{it.quote}”</blockquote>
              <figcaption className="mt-4 flex items-center gap-3">
                <MediaImg id={it.imageId} className="h-10 w-10 rounded-full object-cover" />
                <span>
                  <span className="block font-bold text-indigo">{it.name}</span>
                  <span className="block text-xs text-slate">{it.role}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Spacer / Columns */

export interface SpacerProps {
  size: 'sm' | 'md' | 'lg';
  divider: boolean;
}
export function Spacer(p: SpacerProps) {
  const h = p.size === 'sm' ? 'h-6' : p.size === 'lg' ? 'h-20' : 'h-12';
  return (
    <div className={clsx(h, 'flex items-center')}>
      {p.divider && <hr className="adz-container border-line" />}
    </div>
  );
}

export interface ColumnsProps {
  columns: '2' | '3';
  col1: ComponentType;
  col2: ComponentType;
  col3: ComponentType;
}
export function Columns(p: ColumnsProps) {
  const C1 = p.col1;
  const C2 = p.col2;
  const C3 = p.col3;
  return (
    <div className={clsx('grid gap-0', p.columns === '3' ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
      <div>{C1 && <C1 />}</div>
      <div>{C2 && <C2 />}</div>
      {p.columns === '3' && <div>{C3 && <C3 />}</div>}
    </div>
  );
}
