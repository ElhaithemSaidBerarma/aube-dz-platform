import '@puckeditor/core/puck.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Puck, type Config, type Data, type Field } from '@puckeditor/core';
import { ArrowRight, Eye, Save, Send, Lock, History, RotateCcw, AlertTriangle } from 'lucide-react';
import { SiteContext, type SiteData } from '@aube/blocks';
import { buildPuckConfig } from '@aube/blocks/config';
import type { SiteSettings } from '@aube/shared';
import { formatDate } from '@aube/ui';
import { api, ApiError } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useCategories, useMe, useReference } from '../../lib/me';
import { Badge, ErrorState, Loading, Modal, Tabs, useToast } from '../../components/ui';
import { PublishStatus } from './PublishStatus';

interface PageDetail {
  id: string;
  slug: string;
  pageKind: 'SYSTEM' | 'CUSTOM';
  languages: 'AR_FR' | 'AR_ONLY' | 'FR_ONLY';
  status: string;
  rowVersion: number;
  drafts: Array<{ language: 'AR' | 'FR'; puckData: Data; seoTitle: string; seoDescription: string; updatedAt: string }>;
  versions: Array<{ id: string; versionNo: number; createdAt: string; renderStatus: string; renderError: string | null; activatedAt: string | null; createdBy: string | null }>;
  lock: { by: string; userId: string; at: string } | null;
}
interface Media {
  id: string;
  url: string;
  altAr: string;
  altFr: string;
  width: number;
  height: number;
}

export default function PageEditor() {
  const { id } = useParams();
  const { lang: uiLang, t } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const me = useMe();
  const page = useQuery({ queryKey: ['page', id], queryFn: () => api.get<PageDetail>(`/admin/pages/${id}`) });
  const settings = useQuery({ queryKey: ['site-settings'], queryFn: () => api.get<{ latest: { data: SiteSettings } | null }>('/admin/site-settings'), enabled: !!me.data?.permissions.includes('settings.manage') });
  const media = useQuery({ queryKey: ['media'], queryFn: () => api.get<Media[]>('/admin/media') });
  const services = useReference('services');
  const cats = useCategories();
  const [docLang, setDocLang] = useState<'AR' | 'FR'>('AR');
  const [lockState, setLockState] = useState<'pending' | 'mine' | 'other'>('pending');
  const [lockInfo, setLockInfo] = useState<string | null>(null);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const work = useRef<Record<'AR' | 'FR', { data: Data; seoTitle: string; seoDescription: string } | undefined>>({ AR: undefined, FR: undefined });
  const rowVersion = useRef(0);
  const [seo, setSeo] = useState({ seoTitle: '', seoDescription: '' });

  useEffect(() => {
    if (!page.data) return;
    rowVersion.current = page.data.rowVersion;
    for (const d of page.data.drafts) work.current[d.language] ??= { data: d.puckData, seoTitle: d.seoTitle, seoDescription: d.seoDescription };
    if (page.data.languages === 'FR_ONLY') setDocLang('FR');
  }, [page.data]);
  useEffect(() => {
    const w = work.current[docLang];
    setSeo({ seoTitle: w?.seoTitle ?? '', seoDescription: w?.seoDescription ?? '' });
  }, [docLang, page.data]);

  // soft edit lock (CMS-04): take on open, refresh every 5 minutes, release on leave
  const takeLock = async (force = false) => {
    try {
      await api.post(`/admin/pages/${id}/lock${force ? '?force=true' : ''}`);
      setLockState('mine');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PAGE_LOCKED') {
        setLockState('other');
        const p = await api.get<PageDetail>(`/admin/pages/${id}`);
        setLockInfo(p.lock ? `${p.lock.by} — ${formatDate(p.lock.at, true)}` : null);
      } else toast.error(e);
    }
  };
  useEffect(() => {
    void takeLock();
    const timer = setInterval(() => lockState === 'mine' && void api.post(`/admin/pages/${id}/lock`).catch(() => undefined), 5 * 60_000);
    return () => {
      clearInterval(timer);
      void api.del(`/admin/pages/${id}/lock`).catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const site: SiteData | null = useMemo(() => {
    if (!services.data || !cats.data) return null;
    const s: SiteSettings =
      settings.data?.latest?.data ??
      ({
        contacts: { addressAr: '', addressFr: '', phoneDz: '+213 654 88 00 40', phoneFr: '+33 6 62 36 69 14', whatsapp: '+213654880040', email: 'contact@aube-dz.com', emailBackup: '', instagram: '@aubedz.officiel', tiktok: '', linktree: '' },
        menu: [],
        footerLinks: [],
        seoImageMediaId: null,
        maintenanceMode: false,
        maintenanceMessage: { ar: '', fr: '' },
      } as SiteSettings);
    return {
      lang: docLang === 'AR' ? 'ar' : 'fr',
      settings: s,
      services: services.data.map((x) => ({ ...x, descriptionAr: (x as never as { descriptionAr: string }).descriptionAr ?? '', descriptionFr: (x as never as { descriptionFr: string }).descriptionFr ?? '', icon: (x as never as { icon: string }).icon ?? 'briefcase' })),
      categories: cats.data
        .filter((c) => c.form?.status === 'PUBLISHED' && c.form.visibleOnJoin && !c.hiddenByFlag)
        .sort((a, b) => (a.form!.joinOrder ?? 0) - (b.form!.joinOrder ?? 0))
        .map((c) => ({ code: c.code, nameAr: c.nameAr, nameFr: c.nameFr, descriptionAr: c.descriptionAr, descriptionFr: c.descriptionFr, icon: c.icon })),
      media: Object.fromEntries((media.data ?? []).map((m) => [m.id, { url: m.url, width: m.width, height: m.height, altAr: m.altAr, altFr: m.altFr }])),
      flags: { showPrices: false, investorForm: false },
      pageSlugs: [],
      isEditing: true,
    };
  }, [services.data, cats.data, settings.data, media.data, docLang]);

  const config: Config | null = useMemo(() => {
    if (!site) return null;
    const mediaField: Field<string> = {
      type: 'custom',
      render: ({ value, onChange, readOnly }) => (
        <div>
          <select className="adz-input h-10 text-sm" value={value ?? ''} disabled={readOnly} onChange={(e) => onChange(e.target.value)}>
            <option value="">{t('بدون صورة', 'Aucune image')}</option>
            {(media.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {(docLang === 'AR' ? m.altAr : m.altFr) || m.id.slice(0, 8)}
              </option>
            ))}
          </select>
          {value && media.data?.find((m) => m.id === value) && <img src={media.data.find((m) => m.id === value)!.url} alt="" className="mt-2 max-h-24 rounded border border-line" />}
          <Link to="/media" target="_blank" className="mt-1 block text-xs font-bold text-turquoise-text underline">
            {t('مكتبة الوسائط', 'Médiathèque')}
          </Link>
        </div>
      ),
    };
    const serviceField: Field<string> = {
      type: 'select',
      options: [{ label: '—', value: '' }, ...(services.data ?? []).map((s) => ({ label: docLang === 'AR' ? s.nameAr : s.nameFr, value: s.code }))],
    };
    const categoryField: Field<string> = {
      type: 'select',
      options: (cats.data ?? []).map((c) => ({ label: `${docLang === 'AR' ? c.nameAr : c.nameFr}${c.form?.status !== 'PUBLISHED' ? ' (—)' : ''}`, value: c.code })),
    };
    const base = buildPuckConfig({ media: mediaField, service: serviceField, category: categoryField }, uiLang);
    const dir = docLang === 'AR' ? 'rtl' : 'ltr';
    const l = docLang === 'AR' ? 'ar' : 'fr';
    return {
      ...base,
      root: {
        ...base.root,
        render: ({ children }: { children: React.ReactNode }) => (
          <SiteContext.Provider value={site}>
            <div dir={dir} lang={l} className={l === 'ar' ? 'font-[Tajawal]' : 'font-[Montserrat]'} style={{ fontFamily: l === 'ar' ? 'Tajawal, sans-serif' : 'Montserrat, sans-serif' }}>
              {children}
            </div>
          </SiteContext.Provider>
        ),
      },
    } as Config;
  }, [site, media.data, services.data, cats.data, docLang, uiLang, t]);

  if (page.isLoading || !config) return <Loading />;
  if (page.error || !page.data) return <ErrorState error={page.error} retry={() => page.refetch()} />;
  const p = page.data;
  const langs: Array<'AR' | 'FR'> = p.languages === 'AR_ONLY' ? ['AR'] : p.languages === 'FR_ONLY' ? ['FR'] : ['AR', 'FR'];
  const readOnly = lockState !== 'mine';
  const current = work.current[docLang] ?? { data: { content: [], root: { props: { title: '' } } } as Data, seoTitle: '', seoDescription: '' };

  const save = async (silent = false) => {
    const results = [];
    for (const l of langs) {
      const w = work.current[l];
      if (!w) continue;
      const r = await api.put<{ rowVersion: number; priceWarning: boolean }>(`/admin/pages/${id}/drafts/${l}`, { puckData: w.data, seoTitle: w.seoTitle, seoDescription: w.seoDescription, rowVersion: rowVersion.current });
      rowVersion.current = r.rowVersion;
      results.push(r);
    }
    setDirty(false);
    if (results.some((r) => r.priceWarning)) toast.error(new ApiError(422, 'CONTENT_NOT_ALLOWED', t('تحذير: يبدو أن النص يحتوي على سعر، والأسعار مخفية حاليا.', 'Attention : le texte semble contenir un prix alors que les prix sont masqués.')));
    if (!silent) toast.ok(t('تم حفظ المسودة.', 'Brouillon enregistré.'));
  };
  const guarded = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e);
      if (e instanceof ApiError && e.code === 'ROW_VERSION_CONFLICT') void page.refetch();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="-m-4 md:-m-8">
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-4 py-3">
        <Link to="/pages" className="flex items-center gap-1 text-sm font-bold text-indigo">
          <ArrowRight size={16} className="ltr:rotate-180" /> {t('الصفحات', 'Pages')}
        </Link>
        <span className="ltr font-extrabold text-night">/{p.slug}</span>
        <Badge tone={p.status === 'PUBLISHED' ? 'green' : 'amber'}>{p.status}</Badge>
        {dirty && <Badge tone="amber">{t('تعديلات غير محفوظة', 'Modifications non enregistrées')}</Badge>}
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <PublishStatus />
          <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => setVersionsOpen(true)}>
            <History size={14} /> {t('النسخ', 'Versions')}
          </button>
          <button className="adz-btn adz-btn-outline adz-btn-sm" disabled={readOnly || busy} onClick={() => guarded(() => save())}>
            <Save size={14} /> {t('حفظ المسودة', 'Enregistrer')}
          </button>
          <button
            className="adz-btn adz-btn-outline adz-btn-sm"
            disabled={busy}
            onClick={() =>
              guarded(async () => {
                if (!readOnly) await save(true);
                const r = await api.post<{ token: string }>(`/admin/pages/${id}/preview-token`);
                window.open(`/api/v1/preview/${r.token}?lang=${docLang === 'AR' ? 'ar' : 'fr'}`, '_blank', 'noopener');
              })
            }
          >
            <Eye size={14} /> {t('معاينة خاصة', 'Aperçu privé')}
          </button>
          {me.data?.permissions.includes('cms.publish') && (
            <button
              className="adz-btn adz-btn-accent adz-btn-sm"
              disabled={readOnly || busy}
              onClick={() =>
                guarded(async () => {
                  if (!confirm(t('نشر الصفحة باللغتين؟ تتغير الصفحة للزوار بعد نجاح العرض فقط.', 'Publier la page ? Elle ne change pour les visiteurs qu’après un rendu réussi.'))) return;
                  await save(true);
                  await api.post(`/admin/pages/${id}/publish`);
                  toast.ok(t('جاري النشر…', 'Publication en cours…'));
                  void qc.invalidateQueries({ queryKey: ['release-status'] });
                  void page.refetch();
                })
              }
            >
              <Send size={14} /> {t('نشر', 'Publier')}
            </button>
          )}
        </div>
      </div>

      {lockState === 'other' && (
        <div className="flex flex-wrap items-center gap-3 bg-[#FEF3C7] px-4 py-3 text-sm font-bold text-[#92400E]">
          <Lock size={16} /> {t('هذه الصفحة قيد التعديل من طرف', 'Page en cours de modification par')} {lockInfo}. {t('القراءة فقط.', 'Lecture seule.')}
          <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => void takeLock(true)}>
            {t('استلام التعديل (بعد 30 دقيقة من الخمول)', 'Reprendre (après 30 min d’inactivité)')}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-4 border-b border-line bg-white px-4 pt-2">
        {langs.length > 1 && (
          <Tabs
            value={docLang}
            onChange={(l) => setDocLang(l)}
            tabs={[
              { id: 'AR', label: t('النسخة العربية (من اليمين لليسار)', 'Version arabe (RTL)') },
              { id: 'FR', label: t('النسخة الفرنسية', 'Version française (LTR)') },
            ]}
          />
        )}
        <div className="mb-2 ms-auto grid flex-1 gap-2 sm:grid-cols-2" style={{ minWidth: 320 }}>
          <input
            className="adz-input h-9 text-sm"
            dir={docLang === 'AR' ? 'rtl' : 'ltr'}
            placeholder={t('عنوان SEO (إجباري)', 'Titre SEO (obligatoire)')}
            value={seo.seoTitle}
            disabled={readOnly}
            onChange={(e) => {
              setSeo({ ...seo, seoTitle: e.target.value });
              work.current[docLang] = { ...current, seoTitle: e.target.value };
              setDirty(true);
            }}
          />
          <input
            className="adz-input h-9 text-sm"
            dir={docLang === 'AR' ? 'rtl' : 'ltr'}
            placeholder={t('وصف SEO', 'Description SEO')}
            value={seo.seoDescription}
            disabled={readOnly}
            onChange={(e) => {
              setSeo({ ...seo, seoDescription: e.target.value });
              work.current[docLang] = { ...current, seoDescription: e.target.value };
              setDirty(true);
            }}
          />
        </div>
      </div>

      <div className="aube-puck" dir="ltr">
        <Puck
          key={`${docLang}-${readOnly}`}
          config={config}
          data={current.data}
          height="calc(100vh - 200px)"
          headerTitle={`${p.slug} — ${docLang}`}
          permissions={readOnly ? { drag: false, edit: false, delete: false, duplicate: false, insert: false } : undefined}
          onChange={(data) => {
            work.current[docLang] = { ...(work.current[docLang] ?? current), data };
            setDirty(true);
          }}
          overrides={{ headerActions: () => <></> }}
        />
      </div>

      <Modal open={versionsOpen} onClose={() => setVersionsOpen(false)} title={t('نسخ الصفحة', 'Versions de la page')} wide>
        <table className="adm-table">
          <thead>
            <tr>
              <th>v</th>
              <th>{t('التاريخ', 'Date')}</th>
              <th>{t('بواسطة', 'Par')}</th>
              <th>{t('العرض', 'Rendu')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {p.versions.map((v) => (
              <tr key={v.id}>
                <td className="ltr font-bold">{v.versionNo}</td>
                <td className="ltr text-xs">{formatDate(v.createdAt, true)}</td>
                <td>{v.createdBy ?? '—'}</td>
                <td>
                  <Badge tone={v.renderStatus === 'RENDERED' ? 'green' : v.renderStatus === 'FAILED' ? 'red' : 'amber'}>{v.renderStatus}</Badge>
                  {v.renderError && (
                    <span className="ltr block text-xs text-danger">
                      <AlertTriangle size={12} className="inline" /> {v.renderError.slice(0, 100)}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap">
                  {!readOnly && (
                    <button
                      className="adz-btn adz-btn-outline adz-btn-sm"
                      onClick={() =>
                        guarded(async () => {
                          await api.post(`/admin/pages/${id}/versions/${v.id}/restore`);
                          work.current = { AR: undefined, FR: undefined };
                          setVersionsOpen(false);
                          toast.ok(t('تمت الاستعادة كمسودة جديدة.', 'Restaurée comme nouveau brouillon.'));
                          await page.refetch();
                        })
                      }
                    >
                      <RotateCcw size={14} /> {t('استعادة', 'Restaurer')}
                    </button>
                  )}
                  {v.renderStatus === 'FAILED' && (
                    <button className="adz-btn adz-btn-outline adz-btn-sm ms-1" onClick={() => guarded(async () => void (await api.post(`/admin/pages/${id}/versions/${v.id}/retry-render`)))}>
                      {t('إعادة المحاولة', 'Réessayer')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!p.versions.length && (
              <tr>
                <td colSpan={5} className="text-center text-slate">
                  {t('لم تُنشر بعد.', 'Jamais publiée.')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {p.pageKind === 'CUSTOM' && me.data?.permissions.includes('cms.publish') && (
          <div className="mt-4 flex gap-2 border-t border-line pt-4">
            {p.status === 'PUBLISHED' && (
              <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => guarded(async () => void (await api.post(`/admin/pages/${id}/unpublish`), await page.refetch()))}>
                {t('إلغاء النشر', 'Dépublier')}
              </button>
            )}
            {!p.versions.length && (
              <button
                className="adz-btn adz-btn-danger adz-btn-sm"
                onClick={() =>
                  guarded(async () => {
                    if (!confirm(t('حذف هذه الصفحة؟', 'Supprimer cette page ?'))) return;
                    await api.del(`/admin/pages/${id}`);
                    window.location.href = '/admin/pages';
                  })
                }
              >
                {t('حذف الصفحة', 'Supprimer la page')}
              </button>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
