import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, XCircle, RotateCw } from 'lucide-react';
import { formatDate } from '@aube/ui';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../components/ui';

export interface Release {
  id: string;
  releaseNo: number;
  reason: string;
  status: 'BUILDING' | 'READY' | 'ACTIVE' | 'FAILED' | 'SUPERSEDED';
  error: string | null;
  createdAt: string;
  activatedAt: string | null;
  onDisk?: boolean;
}

/** Site-wide publish status: "Publishing site… / Live / Failed — Retry" (CMS-06 screen). */
export function PublishStatus() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({
    queryKey: ['release-status'],
    queryFn: () => api.get<{ active: Release | null; latest: Release | null }>('/admin/releases/status'),
    refetchInterval: (s) => (s.state.data?.latest?.status === 'BUILDING' || s.state.data?.latest?.status === 'READY' ? 2000 : 15000),
  });
  const latest = q.data?.latest;
  if (!latest) return null;
  const building = latest.status === 'BUILDING' || latest.status === 'READY';
  const failed = latest.status === 'FAILED';
  return (
    <div className={`flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold ${failed ? 'bg-[#FEE2E2] text-[#991B1B]' : building ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-turquoise-soft text-turquoise-text'}`} role="status">
      {building ? <Loader2 size={16} className="animate-spin" /> : failed ? <XCircle size={16} /> : <CheckCircle2 size={16} />}
      {building ? t('جاري نشر الموقع…', 'Publication du site…') : failed ? t('فشل النشر — الموقع الحالي لم يتغير', 'Échec — le site en ligne est inchangé') : t('الموقع منشور', 'Site en ligne')}
      <span className="ltr text-xs font-medium opacity-80">
        #{q.data?.active?.releaseNo ?? '—'} · {formatDate(q.data?.active?.activatedAt, true)}
      </span>
      {failed && (
        <button
          className="ms-2 inline-flex items-center gap-1 underline"
          onClick={() =>
            api
              .post('/admin/releases/rebuild')
              .then(() => qc.invalidateQueries({ queryKey: ['release-status'] }))
              .catch(toast.error)
          }
        >
          <RotateCw size={14} /> {t('إعادة المحاولة', 'Réessayer')}
        </button>
      )}
    </div>
  );
}
