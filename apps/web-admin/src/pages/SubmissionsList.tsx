import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, Search, Paperclip } from 'lucide-react';
import { EXPORT_COLUMNS, STATUS_LABELS, SUBMISSION_STATUSES, type SubmissionStatus } from '@aube/shared';
import { StatusBadge, formatDate } from '@aube/ui';
import { api } from '../lib/api';
import { pickName, useI18n } from '../lib/i18n';
import { useAdmins, useCategories, useMe, useReference } from '../lib/me';
import { Empty, ErrorState, Loading, Modal, PageHeader, Pagination, useToast } from '../components/ui';

interface Row {
  id: string;
  reference: string;
  status: SubmissionStatus;
  category: { code: string; nameAr: string; nameFr: string };
  fullName: string;
  organizationName: string | null;
  country: string;
  wilaya: { nameAr: string; nameFr: string } | null;
  city: string | null;
  assignedAdmin: { id: string; displayName: string } | null;
  followUpAt: string | null;
  submittedAt: string;
  documents: number;
  anonymized: boolean;
}

const FILTER_KEYS = ['q', 'categoryId', 'status', 'service', 'country', 'wilaya', 'sector', 'assignedAdminId', 'from', 'to', 'includeClosed', 'followUpDue'] as const;

export function SubmissionsList() {
  const { lang, t } = useI18n();
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') ?? '');
  const [exportOpen, setExportOpen] = useState(false);
  const cats = useCategories();
  const admins = useAdmins();
  const services = useReference('services');
  const sectors = useReference('sectors');
  const wilayas = useReference('wilayas');
  const countries = useReference('countries');
  const me = useMe();
  const page = Number(sp.get('page') ?? 1);
  const pageSize = Number(sp.get('pageSize') ?? 25);
  const sort = sp.get('sort') ?? '-submittedAt';
  const params = new URLSearchParams();
  for (const k of FILTER_KEYS) if (sp.get(k)) params.set(k, sp.get(k)!);
  params.set('page', String(page));
  params.set('pageSize', String(pageSize));
  params.set('sort', sort);
  const list = useQuery({ queryKey: ['submissions', params.toString()], queryFn: () => api.get<{ items: Row[]; total: number }>(`/admin/submissions?${params}`), placeholderData: keepPreviousData });

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(sp);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setSp(next, { replace: true });
  };
  const filter = Object.fromEntries(FILTER_KEYS.filter((k) => sp.get(k)).map((k) => [k, k === 'wilaya' ? Number(sp.get(k)) : sp.get(k)]));
  const sel = (k: string, label: string, options: Array<{ v: string; l: string }>) => (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-slate">{label}</span>
      <select className="adz-input h-10 text-sm" value={sp.get(k) ?? ''} onChange={(e) => setParam(k, e.target.value || null)}>
        <option value="">{t('الكل', 'Tous')}</option>
        {options.map((o) => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
    </label>
  );
  const sortHeader = (key: string, label: string) => (
    <button type="button" className="font-bold hover:text-indigo" onClick={() => setParam('sort', sort === key ? `-${key}` : sort === `-${key}` ? key : `-${key}`)}>
      {label} {sort === key ? '↑' : sort === `-${key}` ? '↓' : ''}
    </button>
  );

  return (
    <div>
      <PageHeader
        title={t('الطلبات والملفات', 'Demandes')}
        actions={
          me.data?.permissions.includes('exports.create') && (
            <button className="adz-btn adz-btn-outline" onClick={() => setExportOpen(true)}>
              <Download size={16} /> {t('تصدير Excel', 'Export Excel')}
            </button>
          )
        }
      >
        {t('الطلبات المغلقة مخفية افتراضيا.', 'Les demandes clôturées sont masquées par défaut.')}
      </PageHeader>

      <div className="adz-card mb-4 p-4">
        <form
          className="mb-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setParam('q', q.trim() || null);
          }}
        >
          <div className="relative flex-1">
            <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate" />
            <input
              className="adz-input h-11 ps-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('بحث: المرجع، الاسم، البريد، الهاتف، اسم المشروع', 'Rechercher : référence, nom, e-mail, téléphone, projet')}
              aria-label={t('بحث', 'Rechercher')}
            />
          </div>
          <button className="adz-btn adz-btn-primary">{t('بحث', 'Rechercher')}</button>
        </form>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          {sel('categoryId', t('الفئة', 'Catégorie'), (cats.data ?? []).map((c) => ({ v: c.id, l: pickName(lang, c) })))}
          {sel('status', t('الحالة', 'Statut'), SUBMISSION_STATUSES.map((s) => ({ v: s, l: STATUS_LABELS[s][lang] })))}
          {sel('service', t('الخدمة', 'Service'), (services.data ?? []).map((s) => ({ v: s.code, l: pickName(lang, s) })))}
          {sel('sector', t('القطاع', 'Secteur'), (sectors.data ?? []).map((s) => ({ v: s.code, l: pickName(lang, s) })))}
          {sel('country', t('البلد', 'Pays'), (countries.data ?? []).map((s) => ({ v: s.code, l: pickName(lang, s) })))}
          {sel('wilaya', t('الولاية', 'Wilaya'), (wilayas.data ?? []).map((s) => ({ v: s.code, l: `${s.number} - ${pickName(lang, s)}` })))}
          {sel('assignedAdminId', t('المسؤول', 'Responsable'), (admins.data ?? []).map((a) => ({ v: a.id, l: a.displayName })))}
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-slate">{t('من', 'Du')}</span>
            <input type="date" className="adz-input h-10 text-sm" value={sp.get('from') ?? ''} onChange={(e) => setParam('from', e.target.value || null)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-slate">{t('إلى', 'Au')}</span>
            <input type="date" className="adz-input h-10 text-sm" value={sp.get('to') ?? ''} onChange={(e) => setParam('to', e.target.value || null)} />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-bold">
            <input type="checkbox" className="h-4 w-4 accent-[#2E2A7A]" checked={sp.get('includeClosed') === 'true'} onChange={(e) => setParam('includeClosed', e.target.checked ? 'true' : null)} />
            {t('إظهار المغلقة', 'Afficher les clôturées')}
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-bold">
            <input type="checkbox" className="h-4 w-4 accent-[#2E2A7A]" checked={sp.get('followUpDue') === 'true'} onChange={(e) => setParam('followUpDue', e.target.checked ? 'true' : null)} />
            {t('متابعات مستحقة', 'Suivis dus')}
          </label>
          {[...sp.keys()].some((k) => (FILTER_KEYS as readonly string[]).includes(k)) && (
            <button
              className="self-end pb-2 text-start text-sm font-bold text-turquoise-text underline"
              onClick={() => {
                setQ('');
                setSp(new URLSearchParams(), { replace: true });
              }}
            >
              {t('مسح الفلاتر', 'Effacer les filtres')}
            </button>
          )}
        </div>
      </div>

      <div className="adz-card overflow-hidden">
        {list.isLoading ? (
          <Loading />
        ) : list.error ? (
          <ErrorState error={list.error} retry={() => list.refetch()} />
        ) : !list.data?.items.length ? (
          <Empty text={t('لا توجد طلبات مطابقة.', 'Aucune demande ne correspond.')} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{sortHeader('reference', t('المرجع', 'Référence'))}</th>
                    <th>{t('مقدم الطلب', 'Demandeur')}</th>
                    <th>{t('الفئة', 'Catégorie')}</th>
                    <th>{sortHeader('status', t('الحالة', 'Statut'))}</th>
                    <th>{t('المكان', 'Lieu')}</th>
                    <th>{t('المسؤول', 'Responsable')}</th>
                    <th>{sortHeader('followUpAt', t('المتابعة', 'Suivi'))}</th>
                    <th>{sortHeader('submittedAt', t('التاريخ', 'Date'))}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((s) => {
                    const overdue = s.followUpAt && s.followUpAt.slice(0, 10) <= new Date().toISOString().slice(0, 10);
                    return (
                      <tr key={s.id} className={list.isFetching ? 'opacity-60' : ''}>
                        <td>
                          <Link to={`/submissions/${s.id}`} className="ltr font-extrabold text-indigo hover:underline">
                            {s.reference}
                          </Link>
                          {s.documents > 0 && <Paperclip size={13} className="ms-1 inline text-slate" aria-label="documents" />}
                        </td>
                        <td>
                          <span className="font-bold">{s.fullName}</span>
                          {s.organizationName && <span className="block text-xs text-slate">{s.organizationName}</span>}
                        </td>
                        <td>{pickName(lang, s.category)}</td>
                        <td>
                          <StatusBadge status={s.status} lang={lang} />
                        </td>
                        <td className="text-slate">{s.wilaya ? pickName(lang, s.wilaya) : <span className="ltr">{s.country}</span>}</td>
                        <td className="text-slate">{s.assignedAdmin?.displayName ?? '—'}</td>
                        <td className={overdue ? 'ltr font-bold text-danger' : 'ltr text-slate'}>{s.followUpAt ? formatDate(s.followUpAt) : '—'}</td>
                        <td className="ltr text-slate">{formatDate(s.submittedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between border-t border-line">
              <Pagination page={page} pageSize={pageSize} total={list.data.total} onPage={(p) => setParam('page', String(p))} />
              <label className="flex items-center gap-2 px-4 text-sm text-slate">
                {t('عدد الأسطر', 'Lignes')}
                <select className="adz-input h-9 w-20 text-sm" value={pageSize} onChange={(e) => setParam('pageSize', e.target.value)}>
                  {[25, 50, 100].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
      </div>
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} filter={filter} total={list.data?.total ?? 0} />
    </div>
  );
}

const COLUMN_LABELS: Record<string, [string, string]> = {
  reference: ['المرجع', 'Référence'],
  category: ['الفئة', 'Catégorie'],
  status: ['الحالة', 'Statut'],
  submittedAt: ['تاريخ الإيداع', 'Date de dépôt'],
  fullName: ['الاسم', 'Nom'],
  email: ['البريد الإلكتروني', 'E-mail'],
  phone: ['الهاتف', 'Téléphone'],
  country: ['البلد', 'Pays'],
  wilaya: ['الولاية', 'Wilaya'],
  city: ['المدينة', 'Ville'],
  organizationName: ['المؤسسة', 'Entreprise'],
  preferredLanguage: ['لغة التواصل', 'Langue'],
  preferredChannel: ['وسيلة التواصل', 'Canal'],
  assignedAdmin: ['المسؤول', 'Responsable'],
  followUpAt: ['تاريخ المتابعة', 'Date de suivi'],
  services: ['الخدمات', 'Services'],
  sector: ['القطاع', 'Secteur'],
  projectName: ['المشروع', 'Projet'],
  projectStage: ['مرحلة المشروع', 'Stade du projet'],
  customAnswers: ['الإجابات الأخرى', 'Autres réponses'],
};

function ExportModal({ open, onClose, filter, total }: { open: boolean; onClose: () => void; filter: Record<string, unknown>; total: number }) {
  const { lang, t } = useI18n();
  const toast = useToast();
  const [cols, setCols] = useState<string[]>(['reference', 'category', 'status', 'submittedAt', 'fullName', 'country', 'wilaya']);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await api.download('POST', '/admin/exports/submissions', { filter, columns: cols }, 'export.xlsx');
      toast.ok(t('تم إنشاء ملف التصدير.', 'Export généré.'));
      onClose();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('تصدير القائمة إلى Excel', 'Exporter la liste vers Excel')}
      wide
      footer={
        <>
          <button className="adz-btn adz-btn-outline" onClick={onClose}>
            {t('إلغاء', 'Annuler')}
          </button>
          <button className="adz-btn adz-btn-primary" disabled={!ack || !cols.length || busy} onClick={run}>
            <Download size={16} /> {busy ? t('جاري الإنشاء…', 'Génération…') : t('تصدير', 'Exporter')} (<span className="ltr">{total}</span>)
          </button>
        </>
      }
    >
      <p className="mb-3 text-sm text-slate">{t('يتم تصدير القائمة الحالية بالفلاتر المطبقة. اختر الأعمدة اللازمة فقط.', 'La liste actuelle est exportée avec les filtres appliqués. Choisissez uniquement les colonnes nécessaires.')}</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {EXPORT_COLUMNS.map((c) => (
          <label key={c} className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" className="h-4 w-4 accent-[#2E2A7A]" checked={cols.includes(c)} onChange={(e) => setCols((x) => (e.target.checked ? [...x, c] : x.filter((y) => y !== c)))} />
            {COLUMN_LABELS[c][lang === 'ar' ? 0 : 1]}
          </label>
        ))}
      </div>
      <div className="mt-5 rounded-lg bg-[#FEF3C7] p-4 text-sm text-[#92400E]">
        <p className="mb-2 font-extrabold">{t('قواعد التعامل مع الملفات المصدرة', 'Règles de manipulation des exports')}</p>
        <ul className="list-disc space-y-1 ps-5">
          <li>{t('احفظ الملف فقط على أجهزة AUBE DZ المشفرة.', 'Conservez le fichier uniquement sur les appareils chiffrés d’AUBE DZ.')}</li>
          <li>{t('لا ترسله عبر واتساب شخصي أو خدمات سحابية عامة.', 'Ne l’envoyez pas par WhatsApp personnel ni par un cloud public.')}</li>
          <li>{t('احذفه بعد الاستعمال (30 يوما كحد أقصى).', 'Supprimez-le après usage (30 jours maximum).')}</li>
        </ul>
        <label className="mt-3 flex items-center gap-2 font-bold">
          <input type="checkbox" className="h-4 w-4" checked={ack} onChange={(e) => setAck(e.target.checked)} />
          {t('أتعهد باحترام هذه القواعد', 'Je m’engage à respecter ces règles')}
        </label>
      </div>
    </Modal>
  );
}
