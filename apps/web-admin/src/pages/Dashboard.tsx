import clsx from 'clsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BellRing, FolderOpen } from 'lucide-react';
import { StatusBadge, formatDate } from '@aube/ui';
import type { SubmissionStatus } from '@aube/shared';
import { api } from '../lib/api';
import { pickName, useI18n } from '../lib/i18n';
import { ErrorState, Loading, PageHeader } from '../components/ui';
import { actionLabel } from '../lib/audit-labels';

interface Dash {
  kpis: { total: number; new: number; underReview: number; contacted: number; accepted: number; rejected: number; completed: number; withdrawn: number; followUpsDue: number; staleOpen: number };
  openByCategory: Array<{ id: string; code: string; nameAr: string; nameFr: string; count: number }>;
  recent: Array<{ id: string; reference: string; fullName: string; category: { nameAr: string; nameFr: string }; status: SubmissionStatus; assignedAdmin: string | null; submittedAt: string }>;
  activities: Array<{ id: string; action: string; by: string | null; at: string; reference: string | null; entityId: string | null; entityType: string | null }>;
}

export function Dashboard() {
  const { lang, t } = useI18n();
  const [period, setPeriod] = useState<'all' | '30d'>('all');
  const q = useQuery({ queryKey: ['dashboard', period], queryFn: () => api.get<Dash>(`/admin/dashboard?period=${period}`), refetchInterval: 60_000 });
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const d = q.data;
  const cards: Array<{ label: string; value: number; status?: SubmissionStatus; to: string }> = [
    { label: t('إجمالي الطلبات', 'Total des demandes'), value: d.kpis.total, to: '/submissions?includeClosed=true' },
    { label: t('جديد', 'Nouveau'), value: d.kpis.new, status: 'NEW', to: '/submissions?status=NEW' },
    { label: t('قيد الدراسة', "En cours d'étude"), value: d.kpis.underReview, status: 'UNDER_REVIEW', to: '/submissions?status=UNDER_REVIEW' },
    { label: t('تم التواصل', 'Contacté'), value: d.kpis.contacted, status: 'CONTACTED', to: '/submissions?status=CONTACTED' },
    { label: t('مقبول', 'Accepté'), value: d.kpis.accepted, status: 'ACCEPTED', to: '/submissions?status=ACCEPTED' },
    { label: t('مرفوض', 'Refusé'), value: d.kpis.rejected, status: 'REJECTED', to: '/submissions?status=REJECTED' },
    { label: t('مكتمل', 'Terminé'), value: d.kpis.completed, status: 'COMPLETED', to: '/submissions?status=COMPLETED' },
  ];
  const maxCat = Math.max(1, ...d.openByCategory.map((c) => c.count));
  const openTotal = d.openByCategory.reduce((a, c) => a + c.count, 0);
  return (
    <div>
      <PageHeader
        title={t('لوحة القيادة', 'Tableau de bord')}
        actions={
          <div className="flex rounded-lg border border-line bg-white p-1">
            {(['all', '30d'] as const).map((p) => (
              <button key={p} onClick={() => setPeriod(p)} className={clsx('rounded-md px-4 py-1.5 text-sm font-bold', period === p ? 'bg-indigo text-white' : 'text-slate')}>
                {p === 'all' ? t('كل الفترات', 'Toute la période') : t('آخر 30 يوما', '30 derniers jours')}
              </button>
            ))}
          </div>
        }
      >
        {t('ملخص الطلبات الواردة والمتابعات المستحقة لفريق AUBE DZ.', "Synthèse des demandes reçues et des suivis dus pour l'équipe AUBE DZ.")}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className="adz-card p-5 transition-shadow hover:shadow-pop">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate">{c.label}</span>
              {c.status ? <StatusBadge status={c.status} lang={lang} /> : <FolderOpen size={18} className="text-indigo" />}
            </div>
            <p className="mt-3 text-start text-3xl font-extrabold tabular-nums text-indigo">{c.value}</p>
          </Link>
        ))}
        <Link to="/submissions?followUpDue=true&sort=followUpAt" className={clsx('rounded-[14px] border p-5 transition-shadow hover:shadow-pop', d.kpis.followUpsDue ? 'border-[#FCA5A5] bg-[#FEE2E2]' : 'adz-card')}>
          <div className="flex items-center justify-between">
            <span className={clsx('text-sm font-bold', d.kpis.followUpsDue ? 'text-[#991B1B]' : 'text-slate')}>{t('متابعات مستحقة / متأخرة', 'Suivis dus / en retard')}</span>
            <BellRing size={18} className={d.kpis.followUpsDue ? 'text-danger' : 'text-slate'} />
          </div>
          <p className={clsx('mt-3 text-start text-3xl font-extrabold tabular-nums', d.kpis.followUpsDue ? 'text-danger' : 'text-indigo')}>{d.kpis.followUpsDue}</p>
        </Link>
      </div>
      {d.kpis.staleOpen > 0 && (
        <p className="mt-4 rounded-lg bg-[#FEF3C7] p-3 text-sm font-bold text-[#92400E]">
          {t(`${d.kpis.staleOpen} طلبات مفتوحة دون أي نشاط منذ 12 شهرا: قرروا غلقها أو الإبقاء عليها.`, `${d.kpis.staleOpen} demandes ouvertes sans activité depuis 12 mois : décidez de les clôturer ou de les garder.`)}
        </p>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <section className="adz-card p-5">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg">{t('الطلبات المفتوحة حسب الفئة', 'Demandes ouvertes par catégorie')}</h2>
            <span className="text-xs font-bold text-slate">
              {t('المجموع المفتوح', 'Total ouvert')}: <span className="ltr">{openTotal}</span>
            </span>
          </div>
          <ul className="space-y-4">
            {d.openByCategory.map((c, i) => (
              <li key={c.id}>
                <div className="mb-1.5 flex items-center justify-between text-sm font-bold">
                  <span>{pickName(lang, c)}</span>
                  <span className="ltr text-indigo">{c.count}</span>
                </div>
                <div className="h-2.5 rounded-full bg-mist" role="img" aria-label={`${pickName(lang, c)}: ${c.count}`}>
                  <div className={clsx('h-full rounded-full', i % 2 ? 'bg-turquoise' : 'bg-indigo')} style={{ width: `${(c.count / maxCat) * 100}%` }} />
                </div>
              </li>
            ))}
            {!d.openByCategory.length && <li className="text-sm text-slate">{t('لا توجد طلبات مفتوحة.', 'Aucune demande ouverte.')}</li>}
          </ul>
        </section>
        <section className="adz-card p-5">
          <h2 className="mb-4 text-lg">{t('آخر 10 أنشطة', '10 dernières activités')}</h2>
          <ul className="divide-y divide-line">
            {d.activities.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  {actionLabel(a.action, lang)}{' '}
                  {a.reference && (
                    <Link to={`/submissions/${a.entityId}`} className="ltr font-bold text-indigo">
                      {a.reference}
                    </Link>
                  )}
                  {a.by && <span className="text-slate"> — {a.by}</span>}
                </span>
                <span className="ltr shrink-0 text-xs font-bold text-slate">{formatDate(a.at, true)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="adz-card mt-6 overflow-hidden">
        <div className="flex items-center justify-between p-5">
          <h2 className="text-lg">{t('أحدث 10 طلبات واردة', '10 dernières demandes')}</h2>
          <Link to="/submissions" className="text-sm font-bold text-turquoise-text">
            {t('عرض كل الطلبات', 'Voir toutes les demandes')}
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="adm-table">
            <thead>
              <tr>
                <th>{t('المرجع', 'Référence')}</th>
                <th>{t('مقدم الطلب', 'Demandeur')}</th>
                <th>{t('الفئة', 'Catégorie')}</th>
                <th>{t('الحالة', 'Statut')}</th>
                <th>{t('المسؤول', 'Responsable')}</th>
                <th>{t('التاريخ', 'Date')}</th>
              </tr>
            </thead>
            <tbody>
              {d.recent.map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link to={`/submissions/${s.id}`} className="ltr font-extrabold text-indigo">
                      {s.reference}
                    </Link>
                  </td>
                  <td>{s.fullName}</td>
                  <td>{pickName(lang, s.category)}</td>
                  <td>
                    <StatusBadge status={s.status} lang={lang} />
                  </td>
                  <td className="text-slate">{s.assignedAdmin ?? t('غير معين', 'Non assigné')}</td>
                  <td className="ltr text-slate">{formatDate(s.submittedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
