import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { Plus, Trash2, ArrowUp, ArrowDown, Phone, Menu, Wrench, FileText, UserRound, Users } from 'lucide-react';
import type { SiteSettings } from '@aube/shared';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useMe } from '../../lib/me';
import { ErrorState, Field, Loading, PageHeader, useToast } from '../../components/ui';
import { PublishStatus } from './PublishStatus';
import { Administrators, MyAccount } from '../settings/Accounts';

type Link = SiteSettings['menu'][number];
type Section = 'contacts' | 'menu' | 'maintenance' | 'privacy' | 'account' | 'admins';
const SECTIONS: Section[] = ['contacts', 'menu', 'maintenance', 'privacy', 'account', 'admins'];

export function SiteSettingsPage() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['site-settings'], queryFn: () => api.get<{ active: { versionNo: number; data: SiteSettings } | null; latest: { versionNo: number; data: SiteSettings } | null; newerThanActive: boolean }>('/admin/site-settings') });
  const pages = useQuery({ queryKey: ['pages'], queryFn: () => api.get<Array<{ slug: string; status: string }>>('/admin/pages') });
  const notice = useQuery({ queryKey: ['privacy-notice'], queryFn: () => fetch('/api/v1/public/privacy-notice/current').then((r) => r.json() as Promise<{ version: number; contentAr: string; contentFr: string }>) });
  const [params, setParams] = useSearchParams();
  const me = useMe();
  const canManageUsers = !!me.data?.permissions.includes('users.manage');
  const tab: Section = SECTIONS.includes(params.get('section') as Section) ? (params.get('section') as Section) : 'contacts';
  const setTab = (x: Section) => setParams({ section: x }, { replace: true });
  const [s, setS] = useState<SiteSettings | null>(null);
  const [pn, setPn] = useState({ contentAr: '', contentFr: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.data?.latest && !s) setS(structuredClone(q.data.latest.data));
  }, [q.data, s]);
  useEffect(() => {
    if (notice.data) setPn({ contentAr: notice.data.contentAr, contentFr: notice.data.contentFr });
  }, [notice.data]);
  if (q.isLoading || !s) return q.error ? <ErrorState error={q.error} /> : <Loading />;
  const published = (pages.data ?? []).filter((p) => p.status === 'PUBLISHED').map((p) => p.slug);

  const save = async () => {
    setBusy(true);
    try {
      await api.put('/admin/site-settings', s);
      toast.ok(t('تم الحفظ — جاري نشر الموقع كاملا.', 'Enregistré — publication complète du site en cours.'));
      void qc.invalidateQueries({ queryKey: ['site-settings'] });
      void qc.invalidateQueries({ queryKey: ['release-status'] });
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  const c = s.contacts;
  const setC = (k: keyof typeof c, v: string) => setS({ ...s, contacts: { ...c, [k]: v } });
  const linksEditor = (key: 'menu' | 'footerLinks', max: number) => {
    const list = s[key];
    const upd = (l: Link[]) => setS({ ...s, [key]: l });
    return (
      <div>
        {list.map((l, i) => (
          <div key={i} className="mb-2 grid items-center gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <select className="adz-input h-10 text-sm" value={l.slug} onChange={(e) => upd(list.map((x, j) => (j === i ? { ...x, slug: e.target.value } : x)))}>
              {[...new Set([l.slug, ...published])].map((sl) => (
                <option key={sl}>{sl}</option>
              ))}
            </select>
            <input className="adz-input h-10 text-sm" dir="rtl" value={l.label.ar} onChange={(e) => upd(list.map((x, j) => (j === i ? { ...x, label: { ...x.label, ar: e.target.value } } : x)))} aria-label="AR" />
            <input className="adz-input h-10 text-sm" dir="ltr" value={l.label.fr} onChange={(e) => upd(list.map((x, j) => (j === i ? { ...x, label: { ...x.label, fr: e.target.value } } : x)))} aria-label="FR" />
            <div className="flex gap-1">
              <button className="rounded p-2 hover:bg-mist" disabled={i === 0} onClick={() => upd(list.map((x, j) => (j === i - 1 ? list[i] : j === i ? list[i - 1] : x)))} aria-label="up">
                <ArrowUp size={14} />
              </button>
              <button className="rounded p-2 hover:bg-mist" disabled={i === list.length - 1} onClick={() => upd(list.map((x, j) => (j === i + 1 ? list[i] : j === i ? list[i + 1] : x)))} aria-label="down">
                <ArrowDown size={14} />
              </button>
              <button className="rounded p-2 text-danger hover:bg-mist" onClick={() => upd(list.filter((_, j) => j !== i))} aria-label="remove">
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
        {list.length < max && (
          <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => upd([...list, { slug: published[0] ?? 'home', label: { ar: '', fr: '' } }])}>
            <Plus size={14} /> {t('إضافة رابط', 'Ajouter un lien')}
          </button>
        )}
      </div>
    );
  };

  const sections: Array<{ id: Section; label: string; hint: string; icon: typeof Phone; group: 'site' | 'team' }> = [
    { id: 'contacts', label: t('بيانات الاتصال', 'Coordonnées'), hint: t('العنوان، الهواتف، البريد', 'Adresse, téléphones, e-mail'), icon: Phone, group: 'site' },
    { id: 'menu', label: t('القائمة والتذييل', 'Menu et pied de page'), hint: t('روابط التنقل', 'Liens de navigation'), icon: Menu, group: 'site' },
    { id: 'maintenance', label: t('وضع الصيانة', 'Maintenance'), hint: s.maintenanceMode ? t('مفعّل الآن', 'Active maintenant') : t('غير مفعّل', 'Désactivée'), icon: Wrench, group: 'site' },
    { id: 'privacy', label: t('سياسة الخصوصية', 'Politique de confidentialité'), hint: `v${notice.data?.version ?? '—'}`, icon: FileText, group: 'site' },
    { id: 'account', label: t('حسابي', 'Mon compte'), hint: t('الاسم والأمان', 'Nom et sécurité'), icon: UserRound, group: 'team' },
    ...(canManageUsers ? [{ id: 'admins' as Section, label: t('المشرفون', 'Administrateurs'), hint: t('إنشاء وإدارة الحسابات', 'Créer et gérer les comptes'), icon: Users, group: 'team' as const }] : []),
  ];
  const siteSection = tab === 'contacts' || tab === 'menu' || tab === 'maintenance';

  return (
    <div>
      <PageHeader title={t('الإعدادات', 'Paramètres')} actions={<PublishStatus />}>
        {q.data?.newerThanActive
          ? t('توجد نسخة أحدث من النسخة النشطة (قيد النشر أو بعد رجوع).', 'Une version plus récente que la version active existe (publication en cours ou après retour arrière).')
          : t('إعدادات الموقع العام وحسابات فريق الإدارة.', 'Paramètres du site public et comptes de l’équipe.')}{' '}
        <span className="ltr">
          (v{q.data?.active?.versionNo ?? '—'} {t('نشطة', 'active')})
        </span>
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav className="adz-card p-2 lg:sticky lg:top-[88px]" aria-label={t('أقسام الإعدادات', 'Sections des paramètres')}>
          {(['site', 'team'] as const).map((g) => (
            <div key={g} className="mb-1">
              <p className="px-3 pt-3 pb-1 text-[11px] font-extrabold tracking-wider text-slate uppercase">{g === 'site' ? t('الموقع العام', 'Site public') : t('الفريق', 'Équipe')}</p>
              {sections
                .filter((x) => x.group === g)
                .map((x) => {
                  const Icon = x.icon;
                  const active = tab === x.id;
                  return (
                    <button
                      key={x.id}
                      onClick={() => setTab(x.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start transition-colors ${active ? 'bg-indigo text-white' : 'text-night hover:bg-mist'}`}
                    >
                      <Icon size={18} className={active ? 'text-turquoise' : 'text-slate'} />
                      <span className="min-w-0">
                        <span className="block text-sm font-bold">{x.label}</span>
                        <span className={`block truncate text-xs ${active ? 'text-white/70' : 'text-slate'}`}>{x.hint}</span>
                      </span>
                      {x.id === 'maintenance' && s.maintenanceMode && <span className="ms-auto h-2 w-2 shrink-0 rounded-full bg-danger" />}
                    </button>
                  );
                })}
            </div>
          ))}
        </nav>

        <div className="min-w-0">
          {tab === 'account' && <MyAccount />}
          {tab === 'admins' && canManageUsers && <Administrators />}
          {(siteSection || tab === 'privacy') && (
      <div className="adz-card">
        <div className="border-b border-line p-5">
          <h2 className="text-lg">{sections.find((x) => x.id === tab)?.label}</h2>
          <p className="text-sm text-slate">
            {tab === 'privacy'
              ? t('النص المعروض في صفحة الخصوصية والمرتبط بكل طلب جديد.', 'Texte affiché sur la page confidentialité et lié à chaque nouvelle demande.')
              : t('كل حفظ ينشئ نسخة جديدة وينشر الموقع كاملا.', 'Chaque enregistrement crée une version et republie tout le site.')}
          </p>
        </div>
        <div className="p-5">
          {tab === 'contacts' && (
            <div className="grid gap-x-6 md:grid-cols-2 2xl:grid-cols-3">
              <Field label={t('العنوان بالعربية', 'Adresse (arabe)')}>
                <input className="adz-input" dir="rtl" value={c.addressAr} onChange={(e) => setC('addressAr', e.target.value)} />
              </Field>
              <Field label={t('العنوان بالفرنسية', 'Adresse (français)')}>
                <input className="adz-input" dir="ltr" value={c.addressFr} onChange={(e) => setC('addressFr', e.target.value)} />
              </Field>
              <Field label={t('الهاتف (الجزائر)', 'Téléphone (Algérie)')}>
                <input className="adz-input" dir="ltr" value={c.phoneDz} onChange={(e) => setC('phoneDz', e.target.value)} />
              </Field>
              <Field label={t('الهاتف (فرنسا)', 'Téléphone (France)')}>
                <input className="adz-input" dir="ltr" value={c.phoneFr} onChange={(e) => setC('phoneFr', e.target.value)} />
              </Field>
              <Field label={t('واتساب (E.164)', 'WhatsApp (E.164)')} hint="+213654880040">
                <input className="adz-input" dir="ltr" value={c.whatsapp} onChange={(e) => setC('whatsapp', e.target.value)} />
              </Field>
              <Field label={t('البريد الرئيسي', 'E-mail principal')}>
                <input className="adz-input" dir="ltr" value={c.email} onChange={(e) => setC('email', e.target.value)} />
              </Field>
              <Field label={t('البريد الاحتياطي', 'E-mail de secours')}>
                <input className="adz-input" dir="ltr" value={c.emailBackup} onChange={(e) => setC('emailBackup', e.target.value)} />
              </Field>
              <Field label="Instagram">
                <input className="adz-input" dir="ltr" value={c.instagram} onChange={(e) => setC('instagram', e.target.value)} />
              </Field>
              <Field label="TikTok">
                <input className="adz-input" dir="ltr" value={c.tiktok} onChange={(e) => setC('tiktok', e.target.value)} />
              </Field>
              <Field label="Linktree">
                <input className="adz-input" dir="ltr" value={c.linktree} onChange={(e) => setC('linktree', e.target.value)} />
              </Field>
            </div>
          )}
          {tab === 'menu' && (
            <>
              <h3 className="mb-3 text-base">{t('القائمة الرئيسية', 'Menu principal')}</h3>
              {linksEditor('menu', 10)}
              <h3 className="mt-6 mb-3 text-base">{t('روابط التذييل', 'Liens du pied de page')}</h3>
              {linksEditor('footerLinks', 12)}
              <p className="mt-3 text-xs text-slate">{t('الروابط محصورة في الصفحات المنشورة.', 'Liens limités aux pages publiées.')}</p>
            </>
          )}
          {tab === 'maintenance' && (
            <>
              <label className="mb-4 flex items-center gap-3 font-bold">
                <input type="checkbox" className="h-5 w-5 accent-[#C53030]" checked={s.maintenanceMode} onChange={(e) => setS({ ...s, maintenanceMode: e.target.checked })} />
                {t('تفعيل وضع الصيانة (تعرض كل الصفحات رسالة الصيانة)', 'Activer la maintenance (toutes les pages affichent le message)')}
              </label>
              <Field label={t('الرسالة بالعربية', 'Message (arabe)')}>
                <input className="adz-input" dir="rtl" value={s.maintenanceMessage.ar} onChange={(e) => setS({ ...s, maintenanceMessage: { ...s.maintenanceMessage, ar: e.target.value } })} />
              </Field>
              <Field label={t('الرسالة بالفرنسية', 'Message (français)')}>
                <input className="adz-input" dir="ltr" value={s.maintenanceMessage.fr} onChange={(e) => setS({ ...s, maintenanceMessage: { ...s.maintenanceMessage, fr: e.target.value } })} />
              </Field>
            </>
          )}
          {tab === 'privacy' && (
            <>
              <p className="mb-4 rounded-lg bg-[#FEF3C7] p-3 text-sm text-[#92400E]">
                {t('النص الحالي', 'Version actuelle')}: v<span className="ltr">{notice.data?.version}</span>. {t('النشر ينشئ نسخة جديدة تُربط بها الطلبات الجديدة. يجب أن يراجع المحامي النص قبل الإطلاق.', 'Publier crée une nouvelle version liée aux nouvelles demandes. Le texte doit être revu par l’avocat avant la mise en ligne.')}
              </p>
              <div className="grid gap-x-6 xl:grid-cols-2">
              <Field label={t('النص بالعربية', 'Texte arabe')} hint="## titre, **gras**, - liste">
                <textarea className="adz-input font-mono text-sm" dir="rtl" rows={16} value={pn.contentAr} onChange={(e) => setPn({ ...pn, contentAr: e.target.value })} />
              </Field>
              <Field label={t('النص بالفرنسية', 'Texte français')}>
                <textarea className="adz-input font-mono text-sm" dir="ltr" rows={16} value={pn.contentFr} onChange={(e) => setPn({ ...pn, contentFr: e.target.value })} />
              </Field>
              </div>
              <button
                className="adz-btn adz-btn-primary"
                disabled={busy}
                onClick={async () => {
                  if (!confirm(t('نشر نسخة جديدة من سياسة الخصوصية؟', 'Publier une nouvelle version de la politique ?'))) return;
                  setBusy(true);
                  try {
                    await api.put('/admin/privacy-notice', pn);
                    toast.ok();
                    void notice.refetch();
                  } catch (e) {
                    toast.error(e);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t('نشر النسخة الجديدة', 'Publier la nouvelle version')}
              </button>
            </>
          )}
        </div>
        {siteSection && (
          <div className="flex justify-end border-t border-line p-4">
            <button className="adz-btn adz-btn-primary" disabled={busy} onClick={save}>
              {t('حفظ ونشر', 'Enregistrer et publier')}
            </button>
          </div>
        )}
      </div>
          )}
        </div>
      </div>
    </div>
  );
}
