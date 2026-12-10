import { createContext, useContext } from 'react';
import type { SiteSettings } from '@aube/shared';

export type Lang = 'ar' | 'fr';

export interface RefItem {
  code: string;
  nameAr: string;
  nameFr: string;
  descriptionAr: string;
  descriptionFr: string;
  icon: string;
  priceDzd?: string | null;
}

export interface MediaRef {
  url: string;
  width: number;
  height: number;
  altAr: string;
  altFr: string;
}

export interface SiteData {
  lang: Lang;
  settings: SiteSettings;
  services: RefItem[];
  /** Published categories visible on the Join page, in join order. */
  categories: RefItem[];
  media: Record<string, MediaRef>;
  flags: { showPrices: boolean; investorForm: boolean };
  /** Existing page slugs (for link resolution). */
  pageSlugs: string[];
  isEditing?: boolean;
}

export const SiteContext = createContext<SiteData | null>(null);

export function useSite(): SiteData {
  const s = useContext(SiteContext);
  if (!s) throw new Error('SiteContext missing');
  return s;
}

export const t = (lang: Lang, ar: string, fr: string) => (lang === 'ar' ? ar : fr);
export const pick = (lang: Lang, o: { nameAr: string; nameFr: string }) => (lang === 'ar' ? o.nameAr : o.nameFr);

/** Link target stored in block props (no free URLs except https and internal paths). */
export type LinkKind = 'page' | 'form' | 'whatsapp' | 'url' | 'none';
export interface LinkValue {
  kind: LinkKind;
  value: string;
  label: string;
}

export function pageHref(lang: Lang, slug: string): string {
  return slug === 'home' || slug === '' ? `/${lang}/` : `/${lang}/${slug}/`;
}
export function formHref(lang: Lang, categoryCode: string): string {
  return `/${lang}/apply/${categoryCode.toLowerCase().replace(/_/g, '-')}/`;
}
export function whatsappHref(e164: string): string {
  return `https://wa.me/${e164.replace(/[^\d]/g, '')}`;
}

export function resolveLink(site: SiteData, link: LinkValue | undefined): string | null {
  if (!link || link.kind === 'none' || !link.value) return null;
  switch (link.kind) {
    case 'page':
      return pageHref(site.lang, link.value);
    case 'form':
      return formHref(site.lang, link.value);
    case 'whatsapp':
      return whatsappHref(site.settings.contacts.whatsapp);
    case 'url':
      return /^https:\/\//.test(link.value) ? link.value : null;
  }
  return null;
}
