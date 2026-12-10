import { useState } from 'react';
import { Link } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Settings2, Pencil, EyeOff } from 'lucide-react';
import { CATEGORY_ICONS, FORM_STATUS_LABELS } from '@aube/shared';
import { Icon } from '@aube/ui';
import { api } from '../../lib/api';
import { pickName, useI18n } from '../../lib/i18n';
import { useCategories, useMe, type Category } from '../../lib/me';
import { Badge, ErrorState, Field, Loading, Modal, PageHeader, useToast } from '../../components/ui';

export function FormsList() {
  const { lang, t } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const me = useMe();
  const cats = useCategories();
  const [showArchived, setShowArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const [settings, setSettings] = useState<Category | null>(null);
  const [nc, setNc] = useState({ code: '', nameAr: '', nameFr: '', descriptionAr: '', descriptionFr: '', icon: 'star' });
  const refresh = () => qc.invalidateQueries({ queryKey: ['categories'] });
  const canPublish = me.data?.permissions.includes('forms.publish');
  const canManage = me.data?.permissions.includes('categories.manage');

  const lifecycle = async (c: Category, action: 'disable' | 'enable' | 'archive' | 'restore') => {
    const msgs = {
      disable: t('تعطيل النموذج؟ يختفي من صفحة الانضمام ويرفض الطلبات الجديدة. الطلبات الحالية لا تتأثر.', 'Désactiver ? Il disparaît de la page Rejoignez-nous et refuse les nouvelles demandes. Les demandes existantes restent.'),
      enable: t('إعادة تفعيل النموذج؟', 'Réactiver le formulaire ?'),
      archive: t('أرشفة النموذج؟ يختفي أيضا من قائمة المنشئ (قراءة فقط).', 'Archiver ? Il disparaît aussi de la liste du constructeur (lecture seule).'),
      restore: t('استعادة النموذج إلى الحالة المعطلة؟', 'Restaurer le formulaire (désactivé) ?'),
    };
    if (!confirm(msgs[action])) return;
    try {
      await api.post(`/admin/forms/${c.form!.id}/${action}`);
      toast.ok();
      void refresh();
    } catch (e) {
      toast.error(e);
    }
  };

  if (cats.isLoading) return <Loading />;
  if (cats.error) return <ErrorState error={cats.error} retry={() => cats.refetch()} />;
  const list = (cats.data ?? []).filter((c) => showArchived || c.form?.status !== 'ARCHIVED');
  const tone = (s?: string) => (s === 'PUBLISHED' ? 'green' : s === 'DISABLED' ? 'grey' : s === 'ARCHIVED' ? 'red' : 'amber');

  return (
    <div>
      <PageHeader
        title={t('النماذج والفئات', 'Formulaires & catégories')}
        actions={
          canManage && (
            <button
              className="adz-btn adz-btn-primary"
              onClick={() => {
                setNc({ code: '', nameAr: '', nameFr: '', descriptionAr: '', descriptionFr: '', icon: 'star' });
                setCreating(true);
              }}
            >
              <Plus size={16} /> {t('فئة جديدة', 'Nouvelle catégorie')}
            </button>
          )
        }
      >
        {t('كل فئة لها نموذجها الخاص. الحقول الأساسية مقفلة لحماية البيانات والمتطلبات القانونية.', 'Chaque catégorie a son formulaire. Les champs de base sont verrouillés pour protéger les données et les exigences légales.')}
      </PageHeader>
      <label className="mb-3 flex items-center gap-2 text-sm font-bold">
        <input type="checkbox" className="h-4 w-4 accent-[#2E2A7A]" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
        {t('إظهار المؤرشفة', 'Afficher les archivés')}
      </label>
      <div className="adz-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="adm-table">
            <thead>
              <tr>
                <th>{t('الفئة', 'Catégorie')}</th>
                <th>{t('النوع', 'Type')}</th>
                <th>{t('حالة النموذج', 'Statut du formulaire')}</th>
                <th>{t('صفحة الانضمام', 'Page Rejoignez-nous')}</th>
                <th>{t('الطلبات', 'Demandes')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <td>
                    <span className="flex items-center gap-2">
                      <span className="grid h-8 w-8 place-items-center rounded-md bg-indigo-soft text-indigo">
                        <Icon name={c.icon} size={16} />
                      </span>
                      <span>
                        <span className="block font-bold">{pickName(lang, c)}</span>
                        <span className="ltr block text-start text-xs text-slate">{c.code}</span>
                      </span>
                    </span>
                  </td>
                  <td>{c.kind === 'BUILTIN' ? <Badge tone="indigo">{t('مدمجة', 'Intégrée')}</Badge> : <Badge tone="turquoise">{t('مخصصة', 'Personnalisée')}</Badge>}</td>
                  <td>
                    <Badge tone={tone(c.form?.status) as never}>{c.form ? FORM_STATUS_LABELS[c.form.status][lang] : '—'}</Badge>
                    {c.hiddenByFlag && (
                      <span className="mt-1 flex items-center gap-1 text-xs font-bold text-[#92400E]">
                        <EyeOff size={12} /> {t('مخفي — في انتظار المصادقة القانونية', 'Masqué — validation juridique en attente')}
                      </span>
                    )}
                  </td>
                  <td>{c.form?.visibleOnJoin && !c.hiddenByFlag && c.form.status === 'PUBLISHED' ? t('ظاهر', 'Visible') : t('غير ظاهر', 'Masqué')}</td>
                  <td className="ltr">{c.submissions}</td>
                  <td>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {c.form && c.form.status !== 'ARCHIVED' && (
                        <Link to={`/forms/${c.form.id}`} className="adz-btn adz-btn-outline adz-btn-sm">
                          <Pencil size={13} /> {t('تحرير النموذج', 'Modifier le formulaire')}
                        </Link>
                      )}
                      {canManage && (
                        <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => setSettings(structuredClone(c))}>
                          <Settings2 size={13} /> {t('إعدادات الفئة', 'Catégorie')}
                        </button>
                      )}
                      {canPublish && c.form?.status === 'PUBLISHED' && (
                        <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => lifecycle(c, 'disable')}>
                          {t('تعطيل', 'Désactiver')}
                        </button>
                      )}
                      {canPublish && c.form?.status === 'DISABLED' && (
                        <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => lifecycle(c, 'enable')}>
                          {t('تفعيل', 'Réactiver')}
                        </button>
                      )}
                      {canPublish && c.form && c.form.status !== 'ARCHIVED' && c.form.status !== 'PUBLISHED' && (
                        <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => lifecycle(c, 'archive')}>
                          {t('أرشفة', 'Archiver')}
                        </button>
                      )}
                      {canPublish && c.form?.status === 'ARCHIVED' && (
                        <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => lifecycle(c, 'restore')}>
                          {t('استعادة', 'Restaurer')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title={t('فئة جديدة', 'Nouvelle catégorie')}
        footer={
          <button
            className="adz-btn adz-btn-primary"
            disabled={!/^[A-Z][A-Z_]{2,39}$/.test(nc.code) || nc.nameAr.length < 2 || nc.nameFr.length < 2}
            onClick={async () => {
              try {
                await api.post('/admin/categories', nc);
                toast.ok(t('تم إنشاء الفئة ونموذجها كمسودة.', 'Catégorie et formulaire (brouillon) créés.'));
                setCreating(false);
                void refresh();
              } catch (e) {
                toast.error(e);
              }
            }}
          >
            {t('إنشاء', 'Créer')}
          </button>
        }
      >
        <Field label={t('الرمز (لا يمكن تغييره)', 'Code (immuable)')} required hint="PARTNER, VOLUNTEER, EVENT_2027…">
          <input className="adz-input" dir="ltr" value={nc.code} onChange={(e) => setNc({ ...nc, code: e.target.value.toUpperCase().replace(/[^A-Z_]/g, '') })} />
        </Field>
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Field label={t('الاسم بالعربية', 'Nom (arabe)')} required>
            <input className="adz-input" dir="rtl" value={nc.nameAr} onChange={(e) => setNc({ ...nc, nameAr: e.target.value })} />
          </Field>
          <Field label={t('الاسم بالفرنسية', 'Nom (français)')} required>
            <input className="adz-input" dir="ltr" value={nc.nameFr} onChange={(e) => setNc({ ...nc, nameFr: e.target.value })} />
          </Field>
          <Field label={t('الوصف بالعربية', 'Description (arabe)')}>
            <textarea className="adz-input" dir="rtl" rows={2} value={nc.descriptionAr} onChange={(e) => setNc({ ...nc, descriptionAr: e.target.value })} />
          </Field>
          <Field label={t('الوصف بالفرنسية', 'Description (français)')}>
            <textarea className="adz-input" dir="ltr" rows={2} value={nc.descriptionFr} onChange={(e) => setNc({ ...nc, descriptionFr: e.target.value })} />
          </Field>
        </div>
        <IconPicker value={nc.icon} onChange={(icon) => setNc({ ...nc, icon })} />
      </Modal>

      <Modal
        open={!!settings}
        onClose={() => setSettings(null)}
        title={t('إعدادات الفئة', 'Paramètres de la catégorie')}
        footer={
          <>
            {settings?.kind === 'CUSTOM' && canManage && (
              <button
                className="adz-btn adz-btn-danger me-auto"
                onClick={async () => {
                  if (!confirm(t('حذف الفئة ونموذجها المسودة؟', 'Supprimer la catégorie et son brouillon ?'))) return;
                  try {
                    await api.del(`/admin/categories/${settings.id}`);
                    toast.ok();
                    setSettings(null);
                    void refresh();
                  } catch (e) {
                    toast.error(e);
                  }
                }}
              >
                {t('حذف', 'Supprimer')}
              </button>
            )}
            <button
              className="adz-btn adz-btn-primary"
              onClick={async () => {
                const s = settings!;
                try {
                  await api.patch(`/admin/categories/${s.id}`, {
                    nameAr: s.nameAr,
                    nameFr: s.nameFr,
                    descriptionAr: s.descriptionAr,
                    descriptionFr: s.descriptionFr,
                    icon: s.icon,
                    interviewRequired: s.interviewRequired,
                    rowVersion: s.rowVersion,
                  });
                  toast.ok();
                  setSettings(null);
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
        {settings && (
          <>
            <p className="ltr mb-3 text-start text-sm font-bold text-slate">{settings.code}</p>
            <div className="grid gap-x-3 sm:grid-cols-2">
              <Field label={t('الاسم بالعربية', 'Nom (arabe)')}>
                <input className="adz-input" dir="rtl" value={settings.nameAr} onChange={(e) => setSettings({ ...settings, nameAr: e.target.value })} />
              </Field>
              <Field label={t('الاسم بالفرنسية', 'Nom (français)')}>
                <input className="adz-input" dir="ltr" value={settings.nameFr} onChange={(e) => setSettings({ ...settings, nameFr: e.target.value })} />
              </Field>
              <Field label={t('الوصف بالعربية', 'Description (arabe)')}>
                <textarea className="adz-input" dir="rtl" rows={2} value={settings.descriptionAr} onChange={(e) => setSettings({ ...settings, descriptionAr: e.target.value })} />
              </Field>
              <Field label={t('الوصف بالفرنسية', 'Description (français)')}>
                <textarea className="adz-input" dir="ltr" rows={2} value={settings.descriptionFr} onChange={(e) => setSettings({ ...settings, descriptionFr: e.target.value })} />
              </Field>
            </div>
            <IconPicker value={settings.icon} onChange={(icon) => setSettings({ ...settings, icon })} />
            <label className="mt-4 flex items-center gap-3 rounded-lg border border-line p-3 text-sm font-bold">
              <input type="checkbox" className="h-5 w-5 accent-[#2E2A7A]" checked={settings.interviewRequired} disabled={settings.interviewLocked} onChange={(e) => setSettings({ ...settings, interviewRequired: e.target.checked })} />
              <span>
                {t('المقابلة إلزامية قبل القبول', 'Entretien obligatoire avant acceptation')}
                {settings.interviewLocked && <span className="block text-xs font-medium text-slate">{t('مقفل لفئتي الخبير والمستثمر', 'Verrouillé pour Expert et Investisseur')}</span>}
              </span>
            </label>
            {settings.kind === 'CUSTOM' && settings.form?.publishedVersionId && <p className="mt-3 text-xs text-slate">{t('نُشر نموذج هذه الفئة: لا يمكن حذفها، يمكن أرشفة نموذجها فقط.', 'Formulaire déjà publié : la catégorie ne peut plus être supprimée, seulement archivée.')}</p>}
          </>
        )}
      </Modal>
    </div>
  );
}

function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  return (
    <div>
      <span className="adz-label">{t('الأيقونة', 'Icône')}</span>
      <div className="flex flex-wrap gap-2">
        {CATEGORY_ICONS.map((i) => (
          <button key={i} type="button" aria-pressed={value === i} aria-label={i} onClick={() => onChange(i)} className={`grid h-10 w-10 place-items-center rounded-md border ${value === i ? 'border-indigo bg-indigo text-white' : 'border-line text-indigo hover:border-indigo'}`}>
            <Icon name={i} size={18} />
          </button>
        ))}
      </div>
    </div>
  );
}
