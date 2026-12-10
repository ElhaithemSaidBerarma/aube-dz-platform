import type { ReactNode } from 'react';
import { Icon } from '@aube/ui';
import { pageHref, t, whatsappHref, type SiteData, type Lang } from '@aube/blocks';

export const LOGO = '/assets/brand/logo_fr_flat.svg';
export const LOGO_NEG = '/assets/brand/logo_fr_neg.svg';

function LangSwitch({ lang, alternates }: { lang: Lang; alternates: Partial<Record<Lang, string>> }) {
  const item = (l: Lang, label: string) => {
    const href = alternates[l] ? new URL(alternates[l]!).pathname : `/${l}/`;
    return l === lang ? (
      <span aria-current="true" className="rounded-md bg-indigo px-2.5 py-1 text-xs font-extrabold text-white">
        {label}
      </span>
    ) : (
      <a href={href} lang={l} hrefLang={l} className="rounded-md px-2.5 py-1 text-xs font-extrabold text-slate hover:text-indigo">
        {label}
      </a>
    );
  };
  return (
    <div className="flex items-center rounded-lg border border-line bg-mist p-0.5" aria-label={t(lang, 'اللغة', 'Langue')}>
      {item('ar', 'AR')}
      {item('fr', 'FR')}
    </div>
  );
}

export function Header({ site, path, alternates }: { site: SiteData; path: string; alternates: Partial<Record<Lang, string>> }) {
  const { lang, settings } = site;
  const links = settings.menu.filter((m) => m.slug === 'home' || site.pageSlugs.includes(m.slug));
  const nav = links.map((m) => {
    const href = pageHref(lang, m.slug);
    const active = path === href;
    return (
      <a key={m.slug} href={href} aria-current={active ? 'page' : undefined} className={`text-sm font-bold ${active ? 'text-indigo underline decoration-turquoise decoration-2 underline-offset-8' : 'text-night hover:text-indigo'}`}>
        {lang === 'ar' ? m.label.ar : m.label.fr}
      </a>
    );
  });
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">
        {t(lang, 'انتقل إلى المحتوى', 'Aller au contenu')}
      </a>
      <div className="adz-container flex h-[72px] items-center justify-between gap-4">
        <a href={pageHref(lang, 'home')} className="shrink-0" aria-label="AUBE DZ">
          <img src={LOGO} alt="AUBE DZ" width={164} height={36} className="h-9 w-auto" />
        </a>
        <nav aria-label={t(lang, 'القائمة الرئيسية', 'Menu principal')} className="hidden items-center gap-7 lg:flex">
          {nav}
        </nav>
        <div className="flex items-center gap-3">
          <LangSwitch lang={lang} alternates={alternates} />
          <a href={pageHref(lang, 'join')} className="adz-btn adz-btn-primary hidden sm:inline-flex">
            {t(lang, 'انضم إلينا', 'Rejoignez-nous')}
          </a>
          <details className="adz-mobile-menu relative lg:hidden">
            <summary className="grid h-10 w-10 cursor-pointer place-items-center rounded-md border border-line" aria-label={t(lang, 'القائمة', 'Menu')}>
              <span className="adz-burger-open text-xl leading-none">☰</span>
              <span className="adz-burger-close text-xl leading-none">✕</span>
            </summary>
            <div className="absolute end-0 top-12 w-64 rounded-lg border border-line bg-white p-4 shadow-pop">
              <nav className="flex flex-col gap-4">{nav}</nav>
              <a href={pageHref(lang, 'join')} className="adz-btn adz-btn-primary mt-4 w-full">
                {t(lang, 'انضم إلينا', 'Rejoignez-nous')}
              </a>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

export function Footer({ site }: { site: SiteData }) {
  const { lang, settings } = site;
  const c = settings.contacts;
  return (
    <footer className="bg-night text-white">
      <div className="adz-container grid gap-10 py-14 md:grid-cols-[1.4fr_1.2fr_1fr]">
        <div>
          <img src={LOGO_NEG} alt="AUBE DZ" width={164} height={36} className="h-9 w-auto" />
          <p className="mt-4 max-w-sm text-sm leading-7 text-lilac">
            {t(lang, 'من مستهلك إلى منتج — مرافقة إنشاء المؤسسات وتطويرها في الجزائر.', 'Du consommateur au producteur — accompagnement à la création et au développement d’entreprises en Algérie.')}
          </p>
          <p className="mt-3 text-sm font-bold text-turquoise-light">{t(lang, 'راسخون في الجزائر، منفتحون على العالم', 'Ancrés en Algérie, ouverts sur le monde')}</p>
        </div>
        <div>
          <h2 className="mb-4 text-base text-white">{t(lang, 'بيانات التواصل', 'Contact')}</h2>
          <ul className="space-y-2 text-sm text-white/85">
            <li>{lang === 'ar' ? c.addressAr : c.addressFr}</li>
            <li>
              {t(lang, 'واتساب الجزائر: ', 'WhatsApp Algérie : ')}
              <a className="ltr font-bold text-turquoise" href={whatsappHref(c.whatsapp)} rel="noopener noreferrer" target="_blank">
                {c.phoneDz}
              </a>
            </li>
            <li>
              {t(lang, 'فرنسا: ', 'France : ')}
              <a className="ltr font-bold text-turquoise" href={`tel:${c.phoneFr.replace(/\s/g, '')}`}>
                {c.phoneFr}
              </a>
            </li>
            <li>
              {t(lang, 'البريد: ', 'E-mail : ')}
              <a className="ltr font-bold" href={`mailto:${c.email}`}>
                {c.email}
              </a>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="mb-4 text-base text-white">{t(lang, 'روابط', 'Liens')}</h2>
          <ul className="space-y-2 text-sm">
            {settings.footerLinks
              .filter((l) => site.pageSlugs.includes(l.slug))
              .map((l) => (
                <li key={l.slug}>
                  <a href={pageHref(lang, l.slug)} className="text-lilac hover:text-white">
                    {lang === 'ar' ? l.label.ar : l.label.fr}
                  </a>
                </li>
              ))}
            <li className="ltr pt-2 text-start text-xs text-lilac">Instagram / TikTok: {c.instagram}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="adz-container py-5 text-center text-xs text-lilac">© {new Date().getFullYear()} AUBE DZ INVEST PRO — {t(lang, 'جميع الحقوق محفوظة', 'Tous droits réservés')}</p>
      </div>
    </footer>
  );
}

export function WhatsAppButton({ site }: { site: SiteData }) {
  return (
    <a
      href={whatsappHref(site.settings.contacts.whatsapp)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t(site.lang, 'راسلنا عبر واتساب', 'Écrivez-nous sur WhatsApp')}
      className="fixed bottom-5 start-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-turquoise text-night shadow-pop transition-transform hover:scale-105"
    >
      <Icon name="chat" size={26} />
    </a>
  );
}

export function Shell({ site, path, alternates, children }: { site: SiteData; path: string; alternates: Partial<Record<Lang, string>>; children: ReactNode }) {
  // flex column + flex-1 main: the footer stays at the bottom on short pages (legal, privacy…)
  return (
    <div className="flex min-h-screen flex-col">
      <Header site={site} path={path} alternates={alternates} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer site={site} />
      <WhatsAppButton site={site} />
    </div>
  );
}
