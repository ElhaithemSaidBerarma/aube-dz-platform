import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowRight, GripVertical, Lock, Plus, Trash2, Eye, Save, Send, CheckCircle2, Archive, Smartphone, Monitor } from 'lucide-react';
import { CORE_FIELD_KEYS, FIELD_TYPES, generateFieldKey, type FieldType, type FormDefinition, type FormField } from '@aube/forms';
import { FormRenderer, type RefLists } from '@aube/forms/react';
import { DOCUMENT_TYPE_LABELS, FORM_STATUS_LABELS } from '@aube/shared';
import { api, ApiError } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useMe, useReference } from '../../lib/me';
import { Badge, ErrorState, Field, Loading, Modal, Tabs, useToast } from '../../components/ui';

interface FormRow {
  id: string;
  status: string;
  visibleOnJoin: boolean;
  joinOrder: number;
  rowVersion: number;
  draft: FormDefinition;
  publishedVersionId: string | null;
  category: { code: string; kind: string; nameAr: string; nameFr: string; hiddenByFlag: boolean };
}

const TYPE_LABELS: Record<FieldType, [string, string]> = {
  short_text: ['نص قصير', 'Texte court'],
  long_text: ['نص طويل', 'Texte long'],
  number: ['رقم', 'Nombre'],
  email: ['بريد إلكتروني', 'E-mail'],
  phone: ['هاتف', 'Téléphone'],
  date: ['تاريخ', 'Date'],
  single_choice: ['اختيار واحد', 'Choix unique'],
  multi_choice: ['اختيارات متعددة', 'Choix multiples'],
  yes_no: ['نعم / لا', 'Oui / Non'],
  wilaya: ['ولاية', 'Wilaya'],
  country: ['بلد', 'Pays'],
  sector: ['قطاع', 'Secteur'],
  sector_multi: ['قطاعات', 'Secteurs'],
  service_multi: ['خدمات', 'Services'],
  file_upload: ['رفع ملف', 'Envoi de fichier'],
  info: ['فقرة معلومات', 'Paragraphe d’information'],
  consent: ['موافقة', 'Consentement'],
};
const ADDABLE: FieldType[] = FIELD_TYPES.filter((x) => x !== 'consent' && x !== 'sector_multi' && x !== 'service_multi') as FieldType[];
const isLocked = (f: FormField) => f.role === 'core' || f.role === 'reporting';
const bi = (ar = '', fr = '') => ({ ar, fr });

export default function FormBuilder() {
  const { id } = useParams();
  const { lang, t } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const me = useMe();
  const form = useQuery({ queryKey: ['form', id], queryFn: () => api.get<FormRow>(`/admin/forms/${id}`) });
  const versions = useQuery({ queryKey: ['form-versions', id], queryFn: () => api.get<Array<{ id: string; versionNo: number; publishedAt: string; definition: FormDefinition }>>(`/admin/forms/${id}/versions`) });
  const [def, setDef] = useState<FormDefinition | null>(null);
  const [meta, setMeta] = useState({ visibleOnJoin: true, joinOrder: 0 });
  const [rowVersion, setRowVersion] = useState(0);
  const [step, setStep] = useState<string>('contact');
  const [sel, setSel] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issues, setIssues] = useState<Array<{ key?: string; code: string; detail: string }> | null>(null);
  const [preview, setPreview] = useState<null | { lang: 'ar' | 'fr'; width: 'desktop' | 'mobile' }>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const countries = useReference('countries');
  const wilayas = useReference('wilayas');
  const sectors = useReference('sectors');
  const services = useReference('services');

  useEffect(() => {
    if (form.data && !def) {
      setDef(structuredClone(form.data.draft));
      setMeta({ visibleOnJoin: form.data.visibleOnJoin, joinOrder: form.data.joinOrder });
      setRowVersion(form.data.rowVersion);
      setStep(form.data.draft.steps[0]?.id ?? 'contact');
    }
  }, [form.data, def]);
  const published = useMemo(() => versions.data?.find((v) => v.id === form.data?.publishedVersionId)?.definition ?? null, [versions.data, form.data]);
  const publishedKeys = useMemo(() => new Set(published?.fields.map((f) => f.key) ?? []), [published]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  if (form.isLoading || !def) return form.error ? <ErrorState error={form.error} /> : <Loading />;
  const f0 = form.data!;
  const L = (b?: { ar: string; fr: string }) => (b ? (lang === 'ar' ? b.ar || b.fr : b.fr || b.ar) : '');
  const update = (d: FormDefinition) => {
    setDef(d);
    setDirty(true);
    setIssues(null);
  };
  const setField = (key: string, patch: Partial<FormField>) => update({ ...def, fields: def.fields.map((f) => (f.key === key ? { ...f, ...patch } : f)) });
  const stepFields = def.fields.filter((f) => f.step === step);
  const selected = def.fields.find((f) => f.key === sel) ?? null;
  const refs: RefLists = { countries: countries.data ?? [], wilayas: wilayas.data ?? [], sectors: sectors.data ?? [], services: services.data ?? [] };
  const canPublish = me.data?.permissions.includes('forms.publish') && !f0.category.hiddenByFlag;

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const keys = stepFields.map((f) => f.key);
    const moved = arrayMove(keys, keys.indexOf(String(e.active.id)), keys.indexOf(String(e.over.id)));
    const others = def.fields.filter((f) => f.step !== step);
    // keep global order: fields of earlier steps first, then this step in new order, then later steps
    const stepIdx = def.steps.findIndex((s) => s.id === step);
    const before = others.filter((f) => def.steps.findIndex((s) => s.id === f.step) < stepIdx && f.step !== 'review');
    const after = others.filter((f) => !before.includes(f));
    update({ ...def, fields: [...before, ...moved.map((k) => def.fields.find((f) => f.key === k)!), ...after] });
  };

  const addField = (type: FieldType) => {
    const key = generateFieldKey(TYPE_LABELS[type][1], new Set(def.fields.map((f) => f.key)));
    const nf: FormField = {
      key,
      type,
      step,
      role: 'custom',
      required: false,
      label: bi(TYPE_LABELS[type][0], TYPE_LABELS[type][1]),
      ...(type === 'single_choice' || type === 'multi_choice' ? { options: [{ code: 'OPTION_1', label: bi('خيار 1', 'Option 1') }], display: type === 'single_choice' ? 'radio' : 'chips' } : {}),
      ...(type === 'file_upload' ? { documentType: 'OTHER', maxFiles: 1 } : {}),
    };
    const lastIdx = def.fields.map((f) => f.step).lastIndexOf(step);
    const fields = [...def.fields];
    fields.splice(lastIdx + 1, 0, nf);
    update({ ...def, fields });
    setSel(key);
  };
  const removeField = (f: FormField) => {
    if (publishedKeys.has(f.key)) setField(f.key, { retired: !f.retired });
    else {
      update({ ...def, fields: def.fields.filter((x) => x.key !== f.key) });
      setSel(null);
    }
  };

  const save = async (silent = false) => {
    const r = await api.put<{ rowVersion: number }>(`/admin/forms/${id}/draft`, { definition: def, visibleOnJoin: meta.visibleOnJoin, joinOrder: meta.joinOrder, rowVersion });
    setRowVersion(r.rowVersion);
    setDirty(false);
    if (!silent) toast.ok(t('تم حفظ المسودة.', 'Brouillon enregistré.'));
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e);
      if (e instanceof ApiError && e.errors) setIssues(e.errors.map((x) => ({ key: x.key, code: x.message.split(':')[0], detail: x.message })));
    } finally {
      setBusy(false);
    }
  };
  const validate = async () => {
    await save(true);
    const r = await api.post<{ ok: boolean; issues: Array<{ key?: string; code: string; detail: string }> }>(`/admin/forms/${id}/validate`);
    setIssues(r.issues);
    if (r.ok) toast.ok(t('النموذج صالح للنشر.', 'Formulaire valide.'));
    return r.ok;
  };

  const changes = (() => {
    if (!published) return { added: def.fields.length, removed: 0, retired: 0, changed: 0 };
    const pk = new Map(published.fields.map((f) => [f.key, f] as const));
    let added = 0,
      changed = 0,
      retired = 0;
    for (const f of def.fields) {
      const p = pk.get(f.key);
      if (!p) added++;
      else if (f.retired && !p.retired) retired++;
      else if (JSON.stringify(f) !== JSON.stringify(p)) changed++;
    }
    return { added, removed: published.fields.filter((p) => !def.fields.some((f) => f.key === p.key)).length, retired, changed };
  })();

  return (
    <div className="-m-4 md:-m-8">
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-4 py-3">
        <Link to="/forms" className="flex items-center gap-1 text-sm font-bold text-indigo">
          <ArrowRight size={16} className="ltr:rotate-180" /> {t('النماذج', 'Formulaires')}
        </Link>
        <span className="font-extrabold">{L(def.title)}</span>
        <Badge tone={f0.status === 'PUBLISHED' ? 'green' : f0.status === 'DRAFT' ? 'amber' : 'grey'}>{FORM_STATUS_LABELS[f0.status][lang]}</Badge>
        {f0.category.hiddenByFlag && <Badge tone="amber">{t('مخفي — في انتظار المصادقة القانونية', 'Masqué — validation juridique en attente')}</Badge>}
        {published && <span className="ltr text-xs text-slate">v{versions.data?.find((v) => v.id === f0.publishedVersionId)?.versionNo}</span>}
        {dirty && <Badge tone="amber">{t('غير محفوظ', 'Non enregistré')}</Badge>}
        <div className="ms-auto flex flex-wrap gap-2">
          <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => setSettingsOpen(true)}>
            {t('إعدادات النموذج', 'Paramètres du formulaire')}
          </button>
          <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => setPreview({ lang: 'ar', width: 'desktop' })}>
            <Eye size={14} /> {t('معاينة', 'Aperçu')}
          </button>
          <button className="adz-btn adz-btn-outline adz-btn-sm" disabled={busy} onClick={() => run(() => save())}>
            <Save size={14} /> {t('حفظ', 'Enregistrer')}
          </button>
          <button className="adz-btn adz-btn-outline adz-btn-sm" disabled={busy} onClick={() => run(async () => void (await validate()))}>
            <CheckCircle2 size={14} /> {t('تحقق', 'Vérifier')}
          </button>
          {canPublish && (
            <button className="adz-btn adz-btn-accent adz-btn-sm" disabled={busy} onClick={() => run(async () => ((await validate()) ? setPublishOpen(true) : undefined))}>
              <Send size={14} /> {t('نشر', 'Publier')}
            </button>
          )}
        </div>
      </div>

      {issues && issues.length > 0 && (
        <div className="bg-[#FEE2E2] px-4 py-3 text-sm text-[#991B1B]">
          <p className="mb-1 font-extrabold">{t('مشاكل يجب تصحيحها قبل النشر:', 'Problèmes à corriger avant publication :')}</p>
          <ul className="ltr list-disc ps-5 text-start">
            {issues.map((i, n) => (
              <li key={n}>
                {i.key ? (
                  <button className="underline" onClick={() => setSel(i.key!)}>
                    {i.key}
                  </button>
                ) : null}{' '}
                {i.code} — {i.detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid min-h-[calc(100vh-140px)] gap-0 lg:grid-cols-[220px_1fr_380px]">
        {/* steps */}
        <aside className="border-e border-line bg-white p-3">
          <p className="mb-2 px-2 text-xs font-bold text-slate">{t('الخطوات', 'Étapes')}</p>
          {def.steps.map((s, i) => (
            <div key={s.id} className={`mb-1 flex items-center gap-1 rounded-lg ${step === s.id ? 'bg-indigo text-white' : 'hover:bg-mist'}`}>
              <button className="flex-1 px-3 py-2 text-start text-sm font-bold" onClick={() => setStep(s.id)}>
                <span className="ltr">{i + 1}.</span> {L(s.title)}
              </button>
              {s.id !== 'contact' && step === s.id && (
                <button
                  className="p-2 opacity-80 hover:opacity-100"
                  aria-label="remove step"
                  onClick={() => {
                    if (def.fields.some((f) => f.step === s.id)) return toast.error(new ApiError(422, 'VALIDATION_FAILED', t('انقل أو احذف أسئلة الخطوة أولا', 'Déplacez ou supprimez d’abord les questions de l’étape')));
                    update({ ...def, steps: def.steps.filter((x) => x.id !== s.id) });
                    setStep(def.steps[0].id);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
          <button
            className="mt-2 flex items-center gap-1 px-3 text-sm font-bold text-turquoise-text"
            onClick={() => {
              const n = def.steps.length + 1;
              let sid = `step_${n}`;
              while (def.steps.some((s) => s.id === sid)) sid += '_';
              update({ ...def, steps: [...def.steps, { id: sid, title: bi(`خطوة ${n}`, `Étape ${n}`) }] });
              setStep(sid);
            }}
          >
            <Plus size={14} /> {t('إضافة خطوة', 'Ajouter une étape')}
          </button>
          {def.steps.find((s) => s.id === step) && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="mb-1 text-xs font-bold text-slate">{t('عنوان الخطوة', 'Titre de l’étape')}</p>
              <input className="adz-input mb-2 h-9 text-sm" dir="rtl" value={def.steps.find((s) => s.id === step)!.title.ar} onChange={(e) => update({ ...def, steps: def.steps.map((s) => (s.id === step ? { ...s, title: { ...s.title, ar: e.target.value } } : s)) })} aria-label="AR" />
              <input className="adz-input h-9 text-sm" dir="ltr" value={def.steps.find((s) => s.id === step)!.title.fr} onChange={(e) => update({ ...def, steps: def.steps.map((s) => (s.id === step ? { ...s, title: { ...s.title, fr: e.target.value } } : s)) })} aria-label="FR" />
            </div>
          )}
          <p className="mt-4 px-2 text-xs text-slate">{t('خطوة المراجعة والموافقات تضاف تلقائيا في النهاية.', 'L’étape de vérification et les consentements sont ajoutés automatiquement à la fin.')}</p>
        </aside>

        {/* field list */}
        <section className="bg-mist p-4">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={stepFields.map((f) => f.key)} strategy={verticalListSortingStrategy}>
              <ul className="space-y-2">
                {stepFields.map((f) => (
                  <SortableField key={f.key} field={f} selected={sel === f.key} onSelect={() => setSel(f.key)} label={L(f.label)} typeLabel={TYPE_LABELS[f.type][lang === 'ar' ? 0 : 1]} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
          {!stepFields.length && <p className="p-8 text-center text-slate">{t('لا توجد أسئلة في هذه الخطوة.', 'Aucune question dans cette étape.')}</p>}
          <details className="relative mt-4">
            <summary className="adz-btn adz-btn-outline cursor-pointer list-none">
              <Plus size={16} /> {t('إضافة سؤال', 'Ajouter une question')}
            </summary>
            <div className="adz-card absolute z-20 mt-2 grid w-[min(520px,90vw)] grid-cols-2 gap-1 p-2 shadow-pop">
              {ADDABLE.map((ty) => (
                <button key={ty} className="rounded-md px-3 py-2 text-start text-sm font-bold hover:bg-mist" onClick={(e) => (addField(ty), (e.currentTarget.closest('details') as HTMLDetailsElement).removeAttribute('open'))}>
                  {TYPE_LABELS[ty][lang === 'ar' ? 0 : 1]}
                </button>
              ))}
            </div>
          </details>
        </section>

        {/* properties */}
        <aside className="border-s border-line bg-white p-4">
          {!selected ? (
            <p className="text-sm text-slate">{t('اختر سؤالا لتعديل خصائصه.', 'Sélectionnez une question pour modifier ses propriétés.')}</p>
          ) : (
            <Properties
              key={selected.key}
              f={selected}
              def={def}
              publishedKeys={publishedKeys}
              publishedField={published?.fields.find((p) => p.key === selected.key) ?? null}
              onChange={(patch) => setField(selected.key, patch)}
              onRemove={() => removeField(selected)}
              onMove={(stepId) => setField(selected.key, { step: stepId })}
            />
          )}
        </aside>
      </div>

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title={t('إعدادات النموذج', 'Paramètres du formulaire')} wide>
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Field label={t('العنوان بالعربية', 'Titre (arabe)')}>
            <input className="adz-input" dir="rtl" value={def.title.ar} onChange={(e) => update({ ...def, title: { ...def.title, ar: e.target.value } })} />
          </Field>
          <Field label={t('العنوان بالفرنسية', 'Titre (français)')}>
            <input className="adz-input" dir="ltr" value={def.title.fr} onChange={(e) => update({ ...def, title: { ...def.title, fr: e.target.value } })} />
          </Field>
          <Field label={t('المقدمة بالعربية', 'Introduction (arabe)')}>
            <textarea className="adz-input" dir="rtl" rows={2} value={def.intro.ar} onChange={(e) => update({ ...def, intro: { ...def.intro, ar: e.target.value } })} />
          </Field>
          <Field label={t('المقدمة بالفرنسية', 'Introduction (français)')}>
            <textarea className="adz-input" dir="ltr" rows={2} value={def.intro.fr} onChange={(e) => update({ ...def, intro: { ...def.intro, fr: e.target.value } })} />
          </Field>
          <Field label={t('رسالة التأكيد بالعربية', 'Message de confirmation (arabe)')}>
            <textarea className="adz-input" dir="rtl" rows={3} value={def.confirmationMessage.ar} onChange={(e) => update({ ...def, confirmationMessage: { ...def.confirmationMessage, ar: e.target.value } })} />
          </Field>
          <Field label={t('رسالة التأكيد بالفرنسية', 'Message de confirmation (français)')}>
            <textarea className="adz-input" dir="ltr" rows={3} value={def.confirmationMessage.fr} onChange={(e) => update({ ...def, confirmationMessage: { ...def.confirmationMessage, fr: e.target.value } })} />
          </Field>
        </div>
        <label className="mb-3 flex items-center gap-2 font-bold">
          <input type="checkbox" className="h-4 w-4 accent-[#2E2A7A]" checked={meta.visibleOnJoin} onChange={(e) => (setMeta({ ...meta, visibleOnJoin: e.target.checked }), setDirty(true))} />
          {t('ظاهر في صفحة الانضمام', 'Visible sur la page Rejoignez-nous')}
        </label>
        <Field label={t('الترتيب في صفحة الانضمام', 'Ordre sur la page Rejoignez-nous')}>
          <input type="number" min={0} className="adz-input max-w-[120px]" value={meta.joinOrder} onChange={(e) => (setMeta({ ...meta, joinOrder: Number(e.target.value) }), setDirty(true))} />
        </Field>
      </Modal>

      <Modal open={!!preview} onClose={() => setPreview(null)} title={t('معاينة النموذج (مسودة)', 'Aperçu du formulaire (brouillon)')} wide>
        {preview && (
          <>
            <div className="mb-4 flex flex-wrap gap-2">
              <Tabs value={preview.lang} onChange={(l) => setPreview({ ...preview, lang: l })} tabs={[{ id: 'ar', label: 'العربية' }, { id: 'fr', label: 'Français' }]} />
              <div className="ms-auto flex gap-1">
                <button className={`adz-btn adz-btn-sm ${preview.width === 'desktop' ? 'adz-btn-primary' : 'adz-btn-outline'}`} onClick={() => setPreview({ ...preview, width: 'desktop' })} aria-label="desktop">
                  <Monitor size={14} />
                </button>
                <button className={`adz-btn adz-btn-sm ${preview.width === 'mobile' ? 'adz-btn-primary' : 'adz-btn-outline'}`} onClick={() => setPreview({ ...preview, width: 'mobile' })} aria-label="mobile">
                  <Smartphone size={14} />
                </button>
              </div>
            </div>
            <div className={`mx-auto rounded-lg bg-mist p-4 ${preview.width === 'mobile' ? 'max-w-[380px]' : ''}`} dir={preview.lang === 'ar' ? 'rtl' : 'ltr'} lang={preview.lang}>
              <PreviewForm def={def} lang={preview.lang} refs={refs} />
            </div>
          </>
        )}
      </Modal>

      <Modal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={t('نشر نسخة جديدة من النموذج', 'Publier une nouvelle version')}
        footer={
          <>
            <button className="adz-btn adz-btn-outline" onClick={() => setPublishOpen(false)}>
              {t('إلغاء', 'Annuler')}
            </button>
            <button
              className="adz-btn adz-btn-accent"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await api.post<{ versionNo: number }>(`/admin/forms/${id}/publish`);
                  toast.ok(t(`تم نشر النسخة ${r.versionNo}. يظهر النموذج الجديد على الموقع خلال دقيقة.`, `Version ${r.versionNo} publiée. Le formulaire est à jour sur le site sous une minute.`));
                  setPublishOpen(false);
                  void qc.invalidateQueries({ queryKey: ['form', id] });
                  void qc.invalidateQueries({ queryKey: ['form-versions', id] });
                  void qc.invalidateQueries({ queryKey: ['categories'] });
                  void form.refetch();
                })
              }
            >
              <Send size={14} /> {t('نشر', 'Publier')}
            </button>
          </>
        }
      >
        <ul className="mb-4 space-y-1 text-sm">
          <li>
            {t('أسئلة جديدة', 'Questions ajoutées')}: <strong className="ltr">{changes.added}</strong>
          </li>
          <li>
            {t('أسئلة معدلة', 'Questions modifiées')}: <strong className="ltr">{changes.changed}</strong>
          </li>
          <li>
            {t('أسئلة متقاعدة', 'Questions retirées')}: <strong className="ltr">{changes.retired}</strong>
          </li>
          <li>
            {t('أسئلة محذوفة', 'Questions supprimées')}: <strong className="ltr">{changes.removed}</strong>
          </li>
        </ul>
        <p className="rounded-lg bg-indigo-soft p-3 text-sm text-indigo">{t('الطلبات السابقة تبقى مرتبطة بنسختها ولا تتغير أبدا.', 'Les demandes précédentes restent liées à leur version et ne changent jamais.')}</p>
      </Modal>
    </div>
  );
}

function SortableField({ field, selected, onSelect, label, typeLabel }: { field: FormField; selected: boolean; onSelect: () => void; label: string; typeLabel: string }) {
  const { t } = useI18n();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.key });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`flex items-center gap-2 rounded-lg border bg-white p-3 ${selected ? 'border-indigo ring-2 ring-indigo/20' : 'border-line'} ${isDragging ? 'opacity-70 shadow-pop' : ''} ${field.retired ? 'opacity-50' : ''}`}>
      <button className="cursor-grab touch-none p-1 text-slate" {...attributes} {...listeners} aria-label={t('سحب لإعادة الترتيب', 'Glisser pour réordonner')}>
        <GripVertical size={16} />
      </button>
      <button className="min-w-0 flex-1 text-start" onClick={onSelect}>
        <span className="block truncate font-bold text-night">
          {label}
          {field.required && <span className="ms-1 text-danger">*</span>}
        </span>
        <span className="ltr block text-start text-xs text-slate">
          {field.key} · {typeLabel}
        </span>
      </button>
      {isLocked(field) && (
        <span className="adz-chip bg-indigo-soft text-indigo" title={t('حقل مقفل', 'Champ verrouillé')}>
          <Lock size={11} /> {field.role === 'core' ? t('أساسي', 'Base') : t('تقارير', 'Reporting')}
        </span>
      )}
      {field.retired && <span className="adz-chip bg-[#F1F5F9] text-[#475569]">{t('متقاعد', 'Retiré')}</span>}
      {field.condition && <span className="adz-chip bg-turquoise-soft text-turquoise-text">{t('شرطي', 'Conditionnel')}</span>}
    </li>
  );
}

function Properties({ f, def, publishedKeys, publishedField, onChange, onRemove, onMove }: { f: FormField; def: FormDefinition; publishedKeys: Set<string>; publishedField: FormField | null; onChange: (p: Partial<FormField>) => void; onRemove: () => void; onMove: (s: string) => void }) {
  const { lang, t } = useI18n();
  const locked = isLocked(f);
  const core = f.role === 'core';
  const earlier = def.fields.slice(0, def.fields.findIndex((x) => x.key === f.key)).filter((x) => !x.retired && ['single_choice', 'yes_no', 'country'].includes(x.type));
  const condField = earlier.find((x) => x.key === f.condition?.field);
  const publishedCodes = new Set(publishedField?.options?.map((o) => o.code) ?? []);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base">{t('خصائص السؤال', 'Propriétés')}</h3>
        <span className="ltr text-xs text-slate">{f.key}</span>
      </div>
      {locked && <p className="mb-3 rounded-md bg-indigo-soft p-2 text-xs font-bold text-indigo">{core ? t('حقل أساسي مقفل: يمكن تعديل التسمية والمساعدة فقط.', 'Champ de base verrouillé : seuls le libellé et l’aide sont modifiables.') : t('حقل تقارير مقفل: التسميات والخيارات الجديدة فقط.', 'Champ de reporting verrouillé : libellés et nouvelles options uniquement.')}</p>}
      <Field label={t('التسمية بالعربية', 'Libellé (arabe)')} required>
        <input className="adz-input h-10 text-sm" dir="rtl" value={f.label.ar} onChange={(e) => onChange({ label: { ...f.label, ar: e.target.value } })} />
      </Field>
      <Field label={t('التسمية بالفرنسية', 'Libellé (français)')} required>
        <input className="adz-input h-10 text-sm" dir="ltr" value={f.label.fr} onChange={(e) => onChange({ label: { ...f.label, fr: e.target.value } })} />
      </Field>
      {f.type !== 'info' && (
        <div className="grid grid-cols-2 gap-2">
          <Field label={t('مساعدة AR', 'Aide AR')}>
            <input className="adz-input h-10 text-sm" dir="rtl" value={f.help?.ar ?? ''} onChange={(e) => onChange({ help: { ar: e.target.value, fr: f.help?.fr ?? '' } })} />
          </Field>
          <Field label={t('مساعدة FR', 'Aide FR')}>
            <input className="adz-input h-10 text-sm" dir="ltr" value={f.help?.fr ?? ''} onChange={(e) => onChange({ help: { fr: e.target.value, ar: f.help?.ar ?? '' } })} />
          </Field>
        </div>
      )}
      {!locked && f.type !== 'info' && (
        <>
          <label className="mb-3 flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" className="h-4 w-4 accent-[#2E2A7A]" checked={f.required} onChange={(e) => onChange({ required: e.target.checked })} />
            {t('إجباري', 'Obligatoire')}
          </label>
          <Field label={t('الخطوة', 'Étape')}>
            <select className="adz-input h-10 text-sm" value={f.step} onChange={(e) => onMove(e.target.value)}>
              {def.steps.map((s) => (
                <option key={s.id} value={s.id}>
                  {lang === 'ar' ? s.title.ar : s.title.fr}
                </option>
              ))}
            </select>
          </Field>
        </>
      )}
      {!locked && (f.type === 'short_text' || f.type === 'long_text') && (
        <div className="grid grid-cols-2 gap-2">
          <Field label={t('أقل طول', 'Longueur min')}>
            <input type="number" min={0} className="adz-input h-10 text-sm" value={f.rules?.minLength ?? ''} onChange={(e) => onChange({ rules: { ...f.rules, minLength: e.target.value ? Number(e.target.value) : undefined } })} />
          </Field>
          <Field label={t('أقصى طول', 'Longueur max')}>
            <input type="number" min={1} className="adz-input h-10 text-sm" value={f.rules?.maxLength ?? ''} onChange={(e) => onChange({ rules: { ...f.rules, maxLength: e.target.value ? Number(e.target.value) : undefined } })} />
          </Field>
        </div>
      )}
      {!locked && f.type === 'number' && (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Min">
            <input type="number" className="adz-input h-10 text-sm" value={f.rules?.min ?? ''} onChange={(e) => onChange({ rules: { ...f.rules, min: e.target.value ? Number(e.target.value) : undefined } })} />
          </Field>
          <Field label="Max">
            <input type="number" className="adz-input h-10 text-sm" value={f.rules?.max ?? ''} onChange={(e) => onChange({ rules: { ...f.rules, max: e.target.value ? Number(e.target.value) : undefined } })} />
          </Field>
        </div>
      )}
      {!locked && f.type === 'date' && (
        <label className="mb-3 flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" className="h-4 w-4" checked={!!f.rules?.notFuture} onChange={(e) => onChange({ rules: { ...f.rules, notFuture: e.target.checked } })} />
          {t('لا يقبل تاريخا مستقبليا', 'Pas de date future')}
        </label>
      )}
      {f.type === 'file_upload' && (
        <div className="grid grid-cols-2 gap-2">
          <Field label={t('نوع الوثيقة', 'Type de document')}>
            <select className="adz-input h-10 text-sm" value={f.documentType} onChange={(e) => onChange({ documentType: e.target.value })}>
              {Object.keys(DOCUMENT_TYPE_LABELS)
                .filter((c) => c !== 'SIGNED_CONTRACT')
                .map((c) => (
                  <option key={c} value={c}>
                    {DOCUMENT_TYPE_LABELS[c][lang]}
                  </option>
                ))}
            </select>
          </Field>
          <Field label={t('عدد الملفات', 'Nombre de fichiers')}>
            <input type="number" min={1} max={5} className="adz-input h-10 text-sm" value={f.maxFiles ?? 1} onChange={(e) => onChange({ maxFiles: Math.min(5, Math.max(1, Number(e.target.value))) })} />
          </Field>
        </div>
      )}
      {(f.type === 'single_choice' || f.type === 'multi_choice') && !core && (
        <div className="mb-4">
          {f.type === 'single_choice' && !locked && (
            <Field label={t('العرض', 'Affichage')}>
              <select className="adz-input h-10 text-sm" value={f.display ?? 'radio'} onChange={(e) => onChange({ display: e.target.value as FormField['display'] })}>
                <option value="radio">{t('أزرار', 'Boutons radio')}</option>
                <option value="dropdown">{t('قائمة منسدلة', 'Liste déroulante')}</option>
              </select>
            </Field>
          )}
          <span className="adz-label">{t('الخيارات (الرمز لا يتغير بعد النشر)', 'Options (code immuable après publication)')}</span>
          {(f.options ?? []).map((o, i) => {
            const frozen = publishedCodes.has(o.code);
            return (
              <div key={i} className="mb-2 rounded-md border border-line p-2">
                <input
                  className="adz-input ltr mb-1 h-8 text-xs"
                  value={o.code}
                  disabled={frozen}
                  onChange={(e) => onChange({ options: f.options!.map((x, j) => (j === i ? { ...x, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') } : x)) })}
                  aria-label="code"
                />
                <div className="grid grid-cols-2 gap-1">
                  <input className="adz-input h-8 text-xs" dir="rtl" value={o.label.ar} onChange={(e) => onChange({ options: f.options!.map((x, j) => (j === i ? { ...x, label: { ...x.label, ar: e.target.value } } : x)) })} aria-label="AR" />
                  <input className="adz-input h-8 text-xs" dir="ltr" value={o.label.fr} onChange={(e) => onChange({ options: f.options!.map((x, j) => (j === i ? { ...x, label: { ...x.label, fr: e.target.value } } : x)) })} aria-label="FR" />
                </div>
                {!frozen && !locked && (
                  <button className="mt-1 text-xs font-bold text-danger" onClick={() => onChange({ options: f.options!.filter((_, j) => j !== i) })}>
                    {t('حذف', 'Supprimer')}
                  </button>
                )}
              </div>
            );
          })}
          <button className="text-sm font-bold text-turquoise-text" onClick={() => onChange({ options: [...(f.options ?? []), { code: `OPTION_${(f.options?.length ?? 0) + 1}`, label: bi('', '') }] })}>
            + {t('إضافة خيار', 'Ajouter une option')}
          </button>
        </div>
      )}
      {!core && (
        <div className="mb-4 rounded-md bg-mist p-3">
          <span className="adz-label">{t('إظهار فقط إذا…', 'Afficher seulement si…')}</span>
          <select
            className="adz-input mb-2 h-9 text-sm"
            value={f.condition?.field ?? ''}
            onChange={(e) => {
              const cf = earlier.find((x) => x.key === e.target.value);
              onChange({ condition: cf ? { field: cf.key, op: 'equals', value: cf.type === 'yes_no' ? true : cf.type === 'country' ? 'DZ' : cf.options?.[0]?.code ?? '' } : undefined });
            }}
          >
            <option value="">{t('دائما ظاهر', 'Toujours visible')}</option>
            {earlier.map((x) => (
              <option key={x.key} value={x.key}>
                {lang === 'ar' ? x.label.ar : x.label.fr}
              </option>
            ))}
          </select>
          {condField && f.condition && (
            <select
              className="adz-input h-9 text-sm"
              value={String(f.condition.value)}
              onChange={(e) => onChange({ condition: { ...f.condition!, value: condField.type === 'yes_no' ? e.target.value === 'true' : e.target.value } })}
            >
              {condField.type === 'yes_no' ? (
                <>
                  <option value="true">{t('نعم', 'Oui')}</option>
                  <option value="false">{t('لا', 'Non')}</option>
                </>
              ) : condField.type === 'country' ? (
                <>
                  <option value="DZ">DZ</option>
                  <option value="FR">FR</option>
                </>
              ) : (
                condField.options?.map((o) => (
                  <option key={o.code} value={o.code}>
                    {lang === 'ar' ? o.label.ar : o.label.fr}
                  </option>
                ))
              )}
            </select>
          )}
        </div>
      )}
      {!locked && !(CORE_FIELD_KEYS as readonly string[]).includes(f.key) && (
        <button className="adz-btn adz-btn-outline adz-btn-sm text-danger" onClick={onRemove}>
          {publishedKeys.has(f.key) ? (
            <>
              <Archive size={14} /> {f.retired ? t('إعادة تفعيل السؤال', 'Réactiver la question') : t('تقاعد السؤال (له إجابات محتملة)', 'Retirer la question (peut avoir des réponses)')}
            </>
          ) : (
            <>
              <Trash2 size={14} /> {t('حذف السؤال', 'Supprimer la question')}
            </>
          )}
        </button>
      )}
    </div>
  );
}

function PreviewForm({ def, lang, refs }: { def: FormDefinition; lang: 'ar' | 'fr'; refs: RefLists }) {
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  return (
    <FormRenderer
      definition={def}
      lang={lang}
      refs={refs}
      flags={{}}
      answers={answers as never}
      onChange={setAnswers as never}
      uploads={{}}
      mode="preview"
      privacyHref={`/${lang}/privacy/`}
      today={new Date().toISOString().slice(0, 10)}
    />
  );
}
