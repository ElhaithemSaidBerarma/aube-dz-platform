import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import { formatDate } from '@aube/ui';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAdmins, useMe } from '../lib/me';
import { AUDIT_ACTIONS, actionLabel } from '../lib/audit-labels';
import { Empty, ErrorState, Loading, PageHeader, Pagination, Tabs, useToast } from '../components/ui';

interface Ev {
  id: string;
  occurredAt: string;
  actorType: string;
  actor: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  before: unknown;
  after: unknown;
}
interface FailedJob {
  id: string;
  queue: string;
  data: unknown;
  error: string | null;
  attempts: number;
  failedAt: string | null;
}

export function AuditLog() {
  const { lang, t } = useI18n();
  const [tab, setTab] = useState<'events' | 'jobs'>('events');
  const [f, setF] = useState({ actorUserId: '', action: '', entityType: '', from: '', to: '', page: 1 });
  const admins = useAdmins();
  const me = useMe();
  const toast = useToast();
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => [k, String(v)]));
  const q = useQuery({ queryKey: ['audit', params.toString()], queryFn: () => api.get<{ items: Ev[]; total: number; page: number; pageSize: number }>(`/admin/audit-events?${params}`), placeholderData: keepPreviousData, enabled: tab === 'events' });
  const jobs = useQuery({ queryKey: ['failed-jobs'], queryFn: () => api.get<FailedJob[]>('/admin/jobs/failed'), enabled: tab === 'jobs' });
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v, page: 1 }));

  return (
    <div>
      <PageHeader title={t('سجل التدقيق', "Journal d'audit")}>{t('للقراءة فقط — لا يمكن تعديل أو حذف أي حدث.', 'Lecture seule — aucun événement ne peut être modifié ni supprimé.')}</PageHeader>
      <div className="adz-card">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'events', label: t('الأحداث', 'Événements') },
            { id: 'jobs', label: t('المهام الفاشلة', 'Tâches en échec') },
          ]}
        />
        {tab === 'events' && (
          <>
            <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
              <select className="adz-input h-10 text-sm" value={f.actorUserId} onChange={(e) => set('actorUserId', e.target.value)} aria-label={t('المشرف', 'Administrateur')}>
                <option value="">{t('كل المشرفين', 'Tous les administrateurs')}</option>
                {admins.data?.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.displayName}
                  </option>
                ))}
              </select>
              <select className="adz-input h-10 text-sm" value={f.action} onChange={(e) => set('action', e.target.value)} aria-label={t('الإجراء', 'Action')}>
                <option value="">{t('كل الإجراءات', 'Toutes les actions')}</option>
                {AUDIT_ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {actionLabel(a, lang)}
                  </option>
                ))}
              </select>
              <select className="adz-input h-10 text-sm" value={f.entityType} onChange={(e) => set('entityType', e.target.value)} aria-label={t('العنصر', 'Entité')}>
                <option value="">{t('كل العناصر', 'Toutes les entités')}</option>
                {['submission', 'note', 'document', 'person', 'page', 'form', 'category', 'media', 'site_settings', 'site_release', 'export', 'user'].map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
              <input type="date" className="adz-input h-10 text-sm" value={f.from} onChange={(e) => set('from', e.target.value)} aria-label={t('من', 'Du')} />
              <input type="date" className="adz-input h-10 text-sm" value={f.to} onChange={(e) => set('to', e.target.value)} aria-label={t('إلى', 'Au')} />
            </div>
            {q.isLoading ? (
              <Loading />
            ) : q.error ? (
              <ErrorState error={q.error} retry={() => q.refetch()} />
            ) : !q.data?.items.length ? (
              <Empty text={t('لا توجد أحداث مطابقة.', 'Aucun événement ne correspond.')} />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>{t('الوقت', 'Date')}</th>
                        <th>{t('الفاعل', 'Acteur')}</th>
                        <th>{t('الإجراء', 'Action')}</th>
                        <th>{t('العنصر', 'Entité')}</th>
                        <th>{t('التفاصيل', 'Détails')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {q.data.items.map((e) => (
                        <tr key={e.id}>
                          <td className="ltr whitespace-nowrap text-slate">{formatDate(e.occurredAt, true)}</td>
                          <td>{e.actor ?? (e.actorType === 'PUBLIC' ? t('الموقع العام', 'Site public') : t('النظام', 'Système'))}</td>
                          <td className="font-bold">{actionLabel(e.action, lang)}</td>
                          <td>
                            {e.entityType === 'submission' && e.entityId ? (
                              <Link to={`/submissions/${e.entityId}`} className="text-indigo underline">
                                {e.entityType}
                              </Link>
                            ) : (
                              e.entityType ?? '—'
                            )}
                          </td>
                          <td className="max-w-[360px]">
                            <code className="ltr block truncate text-xs text-slate" title={JSON.stringify({ before: e.before, after: e.after })}>
                              {e.after ? JSON.stringify(e.after) : '—'}
                            </code>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination page={q.data.page} pageSize={q.data.pageSize} total={q.data.total} onPage={(p) => setF((x) => ({ ...x, page: p }))} />
              </>
            )}
          </>
        )}
        {tab === 'jobs' &&
          (jobs.isLoading ? (
            <Loading />
          ) : jobs.error ? (
            <ErrorState error={jobs.error} retry={() => jobs.refetch()} />
          ) : !jobs.data?.length ? (
            <Empty text={t('لا توجد مهام فاشلة.', 'Aucune tâche en échec.')} />
          ) : (
            <div className="overflow-x-auto">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t('المهمة', 'Tâche')}</th>
                    <th>{t('الخطأ', 'Erreur')}</th>
                    <th>{t('المحاولات', 'Tentatives')}</th>
                    <th>{t('التاريخ', 'Date')}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {jobs.data.map((j) => (
                    <tr key={j.id}>
                      <td className="ltr font-bold">{j.queue}</td>
                      <td className="ltr max-w-[360px] truncate text-xs text-danger">{j.error}</td>
                      <td className="ltr">{j.attempts}</td>
                      <td className="ltr text-slate">{formatDate(j.failedAt, true)}</td>
                      <td>
                        {me.data?.permissions.includes('settings.manage') && (
                          <button
                            className="adz-btn adz-btn-outline adz-btn-sm"
                            onClick={() =>
                              api
                                .post(`/admin/jobs/${j.id}/retry`)
                                .then(() => toast.ok(t('أعيدت المهمة إلى الطابور.', 'Tâche relancée.')))
                                .catch(toast.error)
                            }
                          >
                            <RotateCw size={14} /> {t('إعادة', 'Relancer')}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </div>
    </div>
  );
}
