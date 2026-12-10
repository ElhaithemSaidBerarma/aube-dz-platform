import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Lock, ExternalLink, History } from 'lucide-react';
import { formatDate } from '@aube/ui';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useMe } from '../../lib/me';
import { Badge, ErrorState, Field, Loading, Modal, PageHeader, useToast } from '../../components/ui';
import { PublishStatus, type Release } from './PublishStatus';

interface PageRow {
  id: string;
  slug: string;
  pageKind: 'SYSTEM' | 'CUSTOM';
  languages: string;
  status: string;
  titleAr: string;
  titleFr: string;
  updatedAt: string;
  lastVersion: { versionNo: number; createdAt: string; renderStatus: string } | null;
  lock: { by: string; at: string } | null;
}

export function PagesList() {
  const { lang, t } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const nav = useNavigate();
  const me = useMe();
  const [creating, setCreating] = useState(false);
  const [releasesOpen, setReleasesOpen] = useState(false);
  const [form, setForm] = useState({ slug: '', languages: 'AR_FR', titleAr: '', titleFr: '' });
  const q = useQuery({ queryKey: ['pages'], queryFn: () => api.get<PageRow[]>('/admin/pages') });
  const releases = useQuery({ queryKey: ['releases'], queryFn: () => api.get<Release[]>('/admin/releases'), enabled: releasesOpen });
  const canPublish = me.data?.permissions.includes('cms.publish');

  const statusTone = (s: string) => (s === 'PUBLISHED' ? 'green' : s === 'UNPUBLISHED' ? 'grey' : 'amber');
  const statusLabel = (s: string) => (s === 'PUBLISHED' ? t('منشورة', 'Publiée') : s === 'UNPUBLISHED' ? t('غير منشورة', 'Dépubliée') : t('مسودة', 'Brouillon'));
  const langLabel = (l: string) => (l === 'AR_FR' ? 'AR + FR' : l === 'AR_ONLY' ? 'AR' : 'FR');

  return (
    <div>
      <PageHeader
        title={t('الصفحات', 'Pages')}
        actions={
          <>
            <PublishStatus />
            <button className="adz-btn adz-btn-outline" onClick={() => setReleasesOpen(true)}>
              <History size={16} /> {t('الإصدارات', 'Versions du site')}
            </button>
            <button className="adz-btn adz-btn-primary" onClick={() => setCreating(true)}>
              <Plus size={16} /> {t('صفحة جديدة', 'Nouvelle page')}
            </button>
          </>
        }
      >
        {t('عدّل النصوص والصور والأزرار والأقسام دون برمجة. تظهر التعديلات للزوار بعد النشر فقط.', 'Modifiez textes, images, boutons et sections sans code. Les visiteurs voient les changements après publication.')}
      </PageHeader>
      <div className="adz-card overflow-hidden">
        {q.isLoading ? (
          <Loading />
        ) : q.error ? (
          <ErrorState error={q.error} retry={() => q.refetch()} />
        ) : (
          <div className="overflow-x-auto">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>{t('الصفحة', 'Page')}</th>
                  <th>{t('النوع', 'Type')}</th>
                  <th>{t('اللغات', 'Langues')}</th>
                  <th>{t('الحالة', 'Statut')}</th>
                  <th>{t('آخر نشر', 'Dernière publication')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {q.data?.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link to={`/pages/${p.id}`} className="font-bold text-indigo hover:underline">
                        {(lang === 'ar' ? p.titleAr : p.titleFr) || p.slug}
                      </Link>
                      <span className="ltr block text-start text-xs text-slate">/{p.slug === 'home' ? '' : p.slug + '/'}</span>
                    </td>
                    <td>{p.pageKind === 'SYSTEM' ? <Badge tone="indigo">{t('نظام', 'Système')}</Badge> : <Badge tone="turquoise">{t('مخصصة', 'Personnalisée')}</Badge>}</td>
                    <td className="ltr">{langLabel(p.languages)}</td>
                    <td>
                      <Badge tone={statusTone(p.status) as never}>{statusLabel(p.status)}</Badge>
                      {p.lastVersion?.renderStatus === 'FAILED' && <Badge tone="red">{t('فشل العرض', 'Rendu échoué')}</Badge>}
                    </td>
                    <td className="ltr text-slate">{p.lastVersion ? `v${p.lastVersion.versionNo} · ${formatDate(p.lastVersion.createdAt, true)}` : '—'}</td>
                    <td className="whitespace-nowrap">
                      {p.lock && (
                        <span className="me-3 inline-flex items-center gap-1 text-xs font-bold text-[#92400E]">
                          <Lock size={12} /> {p.lock.by}
                        </span>
                      )}
                      {p.status === 'PUBLISHED' && (
                        <a className="inline-flex items-center gap-1 text-xs font-bold text-turquoise-text" href={`/${lang}/${p.slug === 'home' ? '' : p.slug + '/'}`} target="_blank" rel="noopener">
                          <ExternalLink size={12} /> {t('عرض', 'Voir')}
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title={t('صفحة جديدة', 'Nouvelle page')}
        footer={
          <>
            <button className="adz-btn adz-btn-outline" onClick={() => setCreating(false)}>
              {t('إلغاء', 'Annuler')}
            </button>
            <button
              className="adz-btn adz-btn-primary"
              disabled={!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug)}
              onClick={async () => {
                try {
                  const r = await api.post<{ id: string }>('/admin/pages', form);
                  void qc.invalidateQueries({ queryKey: ['pages'] });
                  nav(`/pages/${r.id}`);
                } catch (e) {
                  toast.error(e);
                }
              }}
            >
              {t('إنشاء', 'Créer')}
            </button>
          </>
        }
      >
        <Field label={t('الرابط (slug)', 'Adresse (slug)')} required hint={t('حروف لاتينية صغيرة وأرقام وشرطات، مثال: evenement-2027', 'minuscules, chiffres et tirets, ex. evenement-2027')}>
          <input className="adz-input" dir="ltr" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} />
        </Field>
        <Field label={t('اللغات', 'Langues')}>
          <select className="adz-input" value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })}>
            <option value="AR_FR">{t('العربية والفرنسية', 'Arabe et français')}</option>
            <option value="AR_ONLY">{t('العربية فقط', 'Arabe uniquement')}</option>
            <option value="FR_ONLY">{t('الفرنسية فقط', 'Français uniquement')}</option>
          </select>
        </Field>
        <Field label={t('العنوان بالعربية', 'Titre en arabe')}>
          <input className="adz-input" dir="rtl" value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} />
        </Field>
        <Field label={t('العنوان بالفرنسية', 'Titre en français')}>
          <input className="adz-input" dir="ltr" value={form.titleFr} onChange={(e) => setForm({ ...form, titleFr: e.target.value })} />
        </Field>
      </Modal>

      <Modal open={releasesOpen} onClose={() => setReleasesOpen(false)} title={t('إصدارات الموقع', 'Versions du site')} wide>
        <p className="mb-3 text-sm text-slate">{t('كل نشر ينتج إصدارا كاملا. يمكن الرجوع إلى إصدار سابق بنقرة واحدة.', 'Chaque publication crée une version complète. Retour à une version précédente en un clic.')}</p>
        {releases.isLoading ? (
          <Loading />
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{t('السبب', 'Motif')}</th>
                <th>{t('الحالة', 'Statut')}</th>
                <th>{t('التاريخ', 'Date')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {releases.data?.map((r) => (
                <tr key={r.id}>
                  <td className="ltr font-bold">{r.releaseNo}</td>
                  <td className="ltr text-xs">{r.reason}</td>
                  <td>
                    <Badge tone={r.status === 'ACTIVE' ? 'green' : r.status === 'FAILED' ? 'red' : r.status === 'BUILDING' ? 'amber' : 'grey'}>{r.status}</Badge>
                    {r.error && <span className="ltr block text-xs text-danger">{r.error.slice(0, 120)}</span>}
                  </td>
                  <td className="ltr text-xs text-slate">{formatDate(r.createdAt, true)}</td>
                  <td>
                    {canPublish && r.status === 'SUPERSEDED' && r.onDisk && (
                      <button
                        className="adz-btn adz-btn-outline adz-btn-sm"
                        onClick={async () => {
                          if (!confirm(t('الرجوع إلى هذا الإصدار؟', 'Revenir à cette version ?'))) return;
                          try {
                            await api.post(`/admin/releases/${r.id}/activate`);
                            toast.ok(t('تم الرجوع إلى الإصدار.', 'Version réactivée.'));
                            void qc.invalidateQueries({ queryKey: ['releases'] });
                            void qc.invalidateQueries({ queryKey: ['release-status'] });
                          } catch (e) {
                            toast.error(e);
                          }
                        }}
                      >
                        {t('تفعيل', 'Activer')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Modal>
    </div>
  );
}
