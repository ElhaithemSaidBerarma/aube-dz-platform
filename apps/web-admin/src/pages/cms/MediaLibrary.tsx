import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload, Trash2 } from 'lucide-react';
import { formatDate } from '@aube/ui';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useMe } from '../../lib/me';
import { Empty, ErrorState, Field, Loading, Modal, PageHeader, useToast } from '../../components/ui';

interface Media {
  id: string;
  url: string;
  originalFilename: string;
  width: number;
  height: number;
  sizeBytes: number;
  altAr: string;
  altFr: string;
  createdAt: string;
  usedIn: string[];
}

export function MediaLibrary() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const me = useMe();
  const q = useQuery({ queryKey: ['media'], queryFn: () => api.get<Media[]>('/admin/media') });
  const [uploading, setUploading] = useState(false);
  const [edit, setEdit] = useState<Media | null>(null);
  const [form, setForm] = useState<{ file: File | null; altAr: string; altFr: string }>({ file: null, altAr: '', altFr: '' });
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ['media'] });

  return (
    <div>
      <PageHeader
        title={t('مكتبة الوسائط', 'Médiathèque')}
        actions={
          <button
            className="adz-btn adz-btn-primary"
            onClick={() => {
              setForm({ file: null, altAr: '', altFr: '' });
              setUploading(true);
            }}
          >
            <Upload size={16} /> {t('رفع صورة', 'Ajouter une image')}
          </button>
        }
      >
        {t('JPG أو PNG أو WebP حتى 5 ميغابايت. يُعاد ترميز الصور وتُحذف بياناتها الوصفية. النص البديل إجباري باللغتين.', 'JPG, PNG ou WebP jusqu’à 5 Mo. Images ré-encodées, métadonnées supprimées. Texte alternatif obligatoire dans les deux langues.')}
      </PageHeader>
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} retry={() => q.refetch()} />
      ) : !q.data?.length ? (
        <div className="adz-card">
          <Empty text={t('لا توجد صور بعد.', 'Aucune image pour le moment.')} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {q.data.map((m) => (
            <figure key={m.id} className="adz-card overflow-hidden">
              <button className="block w-full" onClick={() => setEdit(m)}>
                <img src={m.url} alt={m.altFr} className="aspect-[4/3] w-full bg-mist object-cover" loading="lazy" />
              </button>
              <figcaption className="p-3 text-xs">
                <p className="font-bold text-night" dir="rtl">
                  {m.altAr}
                </p>
                <p className="text-slate" dir="ltr">
                  {m.altFr}
                </p>
                <p className="ltr mt-1 text-slate">
                  {m.width}×{m.height} · {(m.sizeBytes / 1024).toFixed(0)} KB · {formatDate(m.createdAt)}
                </p>
                <p className="mt-1 text-slate">{m.usedIn.length ? `${t('مستعملة في', 'Utilisée dans')}: ${m.usedIn.join(', ')}` : t('غير مستعملة', 'Non utilisée')}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      <Modal
        open={uploading}
        onClose={() => setUploading(false)}
        title={t('رفع صورة', 'Ajouter une image')}
        footer={
          <button
            className="adz-btn adz-btn-primary"
            disabled={!form.file || !form.altAr.trim() || !form.altFr.trim() || busy}
            onClick={async () => {
              setBusy(true);
              try {
                const fd = new FormData();
                fd.append('altAr', form.altAr);
                fd.append('altFr', form.altFr);
                fd.append('file', form.file!);
                await api.post('/admin/media', fd);
                toast.ok();
                setUploading(false);
                void refresh();
              } catch (e) {
                toast.error(e);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('رفع', 'Envoyer')}
          </button>
        }
      >
        <Field label={t('الصورة', 'Image')} required>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="adz-input pt-2.5" onChange={(e) => setForm({ ...form, file: e.target.files?.[0] ?? null })} />
        </Field>
        <Field label={t('النص البديل بالعربية', 'Texte alternatif (arabe)')} required>
          <input className="adz-input" dir="rtl" value={form.altAr} onChange={(e) => setForm({ ...form, altAr: e.target.value })} />
        </Field>
        <Field label={t('النص البديل بالفرنسية', 'Texte alternatif (français)')} required>
          <input className="adz-input" dir="ltr" value={form.altFr} onChange={(e) => setForm({ ...form, altFr: e.target.value })} />
        </Field>
        <p className="text-xs text-slate">{t('صور الأشخاص: يلزم الحصول على موافقتهم.', 'Photos de personnes : leur consentement est requis.')}</p>
      </Modal>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={t('تعديل الصورة', "Modifier l'image")}
        footer={
          <>
            {me.data?.permissions.includes('cms.publish') && (
              <button
                className="adz-btn adz-btn-danger me-auto"
                disabled={!!edit?.usedIn.length}
                title={edit?.usedIn.length ? t('مستعملة في صفحة', 'Utilisée par une page') : ''}
                onClick={async () => {
                  try {
                    await api.del(`/admin/media/${edit!.id}`);
                    toast.ok();
                    setEdit(null);
                    void refresh();
                  } catch (e) {
                    toast.error(e);
                  }
                }}
              >
                <Trash2 size={14} /> {t('حذف', 'Supprimer')}
              </button>
            )}
            <button
              className="adz-btn adz-btn-primary"
              onClick={async () => {
                try {
                  await api.patch(`/admin/media/${edit!.id}`, { altAr: edit!.altAr, altFr: edit!.altFr });
                  toast.ok();
                  setEdit(null);
                  void refresh();
                } catch (e) {
                  toast.error(e);
                }
              }}
            >
              {t('حفظ', 'Enregistrer')}
            </button>
          </>
        }
      >
        {edit && (
          <>
            <img src={edit.url} alt="" className="mb-4 max-h-56 w-full rounded object-contain" />
            <Field label={t('النص البديل بالعربية', 'Texte alternatif (arabe)')} required>
              <input className="adz-input" dir="rtl" value={edit.altAr} onChange={(e) => setEdit({ ...edit, altAr: e.target.value })} />
            </Field>
            <Field label={t('النص البديل بالفرنسية', 'Texte alternatif (français)')} required>
              <input className="adz-input" dir="ltr" value={edit.altFr} onChange={(e) => setEdit({ ...edit, altFr: e.target.value })} />
            </Field>
          </>
        )}
      </Modal>
    </div>
  );
}
