import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DOCUMENT_TYPE_LABELS, ADMIN_DOCUMENT_SOURCES, DOCUMENT_SOURCE_LABELS, NOTE_CHANNEL_LABELS, REASON_CODE_LABELS, STATUS_LABELS, TRANSITION_ACTION_LABELS, type SubmissionStatus } from '@aube/shared';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { Field, Modal, useToast } from '../components/ui';
import type { Detail, DocVersion, NoteRow, Transition } from './detail-types';

const todayAlgiers = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers' }).format(new Date());

/* ---------------------------------------------------------------- status change (ADM-05) */
export function StatusModal({ open, onClose, detail, onDone }: { open: boolean; onClose: () => void; detail: Detail; onDone: () => void }) {
  const { lang, t } = useI18n();
  const toast = useToast();
  const allowed = useQuery({ queryKey: ['allowed', detail.id, detail.status], queryFn: () => api.get<Transition[]>(`/admin/submissions/${detail.id}/allowed-transitions`), enabled: open });
  const [to, setTo] = useState<SubmissionStatus | ''>('');
  const [reasonCode, setReasonCode] = useState('');
  const [reason, setReason] = useState('');
  const [interview, setInterview] = useState(false);
  const [heldOn, setHeldOn] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setTo('');
      setReason('');
      setReasonCode('');
      setInterview(false);
      setHeldOn('');
    }
  }, [open]);
  const rule = allowed.data?.find((x) => x.toStatus === to);
  const reasonCodes = to === 'REJECTED' ? ['SPAM', 'DUPLICATE', 'OUT_OF_SCOPE', 'NO_ANSWER', 'APPLICANT_DECLINED', 'NOT_ELIGIBLE', 'OTHER'] : to === 'WITHDRAWN' ? ['APPLICANT_REQUEST', 'NO_ANSWER', 'OTHER'] : [];
  const valid = !!rule && (!rule.reasonRequired || reason.trim().length >= 3) && (!rule.interviewConfirmationRequired || (interview && heldOn && heldOn <= todayAlgiers())) && (!reasonCodes.length || reasonCode);
  const save = async () => {
    setBusy(true);
    try {
      await api.post(`/admin/submissions/${detail.id}/transitions`, {
        toStatus: to,
        ...(reasonCode ? { reasonCode } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(rule?.interviewConfirmationRequired ? { interviewConfirmed: interview, interviewHeldOn: heldOn } : {}),
        rowVersion: detail.rowVersion,
      });
      toast.ok(t('تم تغيير الحالة.', 'Statut modifié.'));
      onDone();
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
      title={t('تغيير الحالة', 'Changer le statut')}
      footer={
        <>
          <button className="adz-btn adz-btn-outline" onClick={onClose}>
            {t('إلغاء', 'Annuler')}
          </button>
          <button className={`adz-btn ${to === 'REJECTED' ? 'adz-btn-danger' : 'adz-btn-primary'}`} disabled={!valid || busy} onClick={save}>
            {t('تأكيد', 'Confirmer')}
          </button>
        </>
      }
    >
      <p className="mb-4 text-sm text-slate">
        {t('الحالة الحالية', 'Statut actuel')}: <strong className="text-night">{STATUS_LABELS[detail.status][lang]}</strong>
      </p>
      <div className="mb-4 grid gap-2">
        {allowed.data?.map((tr) => (
          <label key={tr.toStatus} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm font-bold ${to === tr.toStatus ? 'border-indigo bg-indigo-soft' : 'border-line'}`}>
            <input type="radio" name="to" className="accent-[#2E2A7A]" checked={to === tr.toStatus} onChange={() => setTo(tr.toStatus)} />
            {tr.reopen ? t('إعادة الفتح (قيد الدراسة)', 'Rouvrir (en cours d’étude)') : TRANSITION_ACTION_LABELS[tr.toStatus][lang]}
            {tr.reasonRequired && <span className="ms-auto text-xs font-medium text-slate">{t('السبب إجباري', 'motif obligatoire')}</span>}
          </label>
        ))}
        {allowed.data?.length === 0 && <p className="text-sm text-slate">{t('لا توجد انتقالات متاحة.', 'Aucune transition possible.')}</p>}
      </div>
      {reasonCodes.length > 0 && (
        <Field label={t('نوع السبب', 'Type de motif')} required>
          <select className="adz-input" value={reasonCode} onChange={(e) => setReasonCode(e.target.value)}>
            <option value="">{t('اختر…', 'Choisir…')}</option>
            {reasonCodes.map((c) => (
              <option key={c} value={c}>
                {REASON_CODE_LABELS[c][lang]}
              </option>
            ))}
          </select>
        </Field>
      )}
      {rule && (
        <Field label={t('السبب / تعليق', 'Motif / commentaire')} required={rule.reasonRequired}>
          <textarea className="adz-input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} />
        </Field>
      )}
      {rule?.interviewConfirmationRequired && (
        <div className="rounded-lg border border-[#FCD34D] bg-[#FEF3C7] p-4">
          <p className="mb-3 text-sm font-bold text-[#92400E]">{t('المقابلة إلزامية قبل قبول هذه الفئة (تتم خارج المنصة).', 'Entretien obligatoire avant d’accepter cette catégorie (mené hors plateforme).')}</p>
          <label className="mb-3 flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" className="h-4 w-4 accent-[#2E2A7A]" checked={interview} onChange={(e) => setInterview(e.target.checked)} />
            {t('تمت المقابلة', 'Entretien réalisé')}
          </label>
          <Field label={t('تاريخ المقابلة', "Date de l'entretien")} required>
            <input type="date" className="adz-input max-w-[220px]" max={todayAlgiers()} value={heldOn} onChange={(e) => setHeldOn(e.target.value)} />
          </Field>
          <p className="text-xs text-[#92400E]">{t('يُنصح بإضافة ملاحظة اتصال تلخص المقابلة.', "Il est recommandé d'ajouter une note de contact résumant l'entretien.")}</p>
        </div>
      )}
      {to === 'ACCEPTED' && <p className="mt-3 text-xs text-slate">{t('القبول لا يعني توقيع عقد ولا أي تمويل.', 'Accepter ne signifie ni contrat signé ni financement.')}</p>}
    </Modal>
  );
}

/* ---------------------------------------------------------------- notes (ADM-06/07) */
export function NoteModal({ open, onClose, submissionId, kind, editing, onDone }: { open: boolean; onClose: () => void; submissionId: string; kind: 'NOTE' | 'CONTACT'; editing?: NoteRow | null; onDone: () => void }) {
  const { lang, t } = useI18n();
  const toast = useToast();
  const [body, setBody] = useState('');
  const [channel, setChannel] = useState('PHONE');
  const [direction, setDirection] = useState('OUTGOING');
  const [occurred, setOccurred] = useState('');
  const [busy, setBusy] = useState(false);
  const isContact = (editing?.kind ?? kind) === 'CONTACT';
  useEffect(() => {
    if (!open) return;
    setBody(editing?.current.body ?? '');
    setChannel(editing?.current.contactChannel ?? 'PHONE');
    setDirection(editing?.current.contactDirection ?? 'OUTGOING');
    const d = editing?.current.occurredAt ? new Date(editing.current.occurredAt) : new Date();
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setOccurred(local);
  }, [open, editing]);
  const save = async () => {
    setBusy(true);
    try {
      const contact = isContact ? { contactChannel: channel, contactDirection: direction, occurredAt: new Date(occurred).toISOString() } : {};
      if (editing) await api.post(`/admin/notes/${editing.id}/versions`, { body, ...contact, rowVersion: editing.rowVersion });
      else await api.post(`/admin/submissions/${submissionId}/notes`, { kind, body, ...contact });
      toast.ok();
      onDone();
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
      title={editing ? t('تعديل (نسخة جديدة)', 'Modifier (nouvelle version)') : isContact ? t('إضافة ملاحظة اتصال', 'Ajouter une note de contact') : t('إضافة ملاحظة داخلية', 'Ajouter une note interne')}
      footer={
        <>
          <button className="adz-btn adz-btn-outline" onClick={onClose}>
            {t('إلغاء', 'Annuler')}
          </button>
          <button className="adz-btn adz-btn-primary" disabled={!body.trim() || busy || (isContact && !occurred)} onClick={save}>
            {t('حفظ', 'Enregistrer')}
          </button>
        </>
      }
    >
      {isContact && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t('الوسيلة', 'Canal')} required>
            <select className="adz-input" value={channel} onChange={(e) => setChannel(e.target.value)}>
              {Object.keys(NOTE_CHANNEL_LABELS).map((c) => (
                <option key={c} value={c}>
                  {NOTE_CHANNEL_LABELS[c][lang]}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('الاتجاه', 'Sens')} required>
            <select className="adz-input" value={direction} onChange={(e) => setDirection(e.target.value)}>
              <option value="OUTGOING">{t('صادر', 'Sortant')}</option>
              <option value="INCOMING">{t('وارد', 'Entrant')}</option>
            </select>
          </Field>
          <Field label={t('التاريخ والوقت', 'Date et heure')} required>
            <input type="datetime-local" className="adz-input" value={occurred} onChange={(e) => setOccurred(e.target.value)} />
          </Field>
        </div>
      )}
      <Field label={isContact ? t('ملخص الاتصال', 'Résumé de l’échange') : t('الملاحظة', 'Note')} required hint={t('داخلي — لا يراه صاحب الطلب أبدا.', 'Interne — jamais visible par le demandeur.')}>
        <textarea className="adz-input" rows={6} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />
      </Field>
    </Modal>
  );
}

/* ---------------------------------------------------------------- admin upload (ADM-10) */
export function UploadModal({ open, onClose, submissionId, onDone }: { open: boolean; onClose: () => void; submissionId: string; onDone: () => void }) {
  const { lang, t } = useI18n();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState('OTHER');
  const [source, setSource] = useState('ADMIN_EMAIL');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setFile(null);
  }, [open]);
  const save = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('documentType', type);
      fd.append('source', source);
      fd.append('file', file);
      await api.post(`/admin/submissions/${submissionId}/documents`, fd);
      toast.ok(t('تم رفع الوثيقة — الفحص جار.', 'Document ajouté — analyse en cours.'));
      onDone();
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
      title={t('رفع وثيقة نيابة عن صاحب الطلب', 'Ajouter un document pour le demandeur')}
      footer={
        <>
          <button className="adz-btn adz-btn-outline" onClick={onClose}>
            {t('إلغاء', 'Annuler')}
          </button>
          <button className="adz-btn adz-btn-primary" disabled={!file || busy} onClick={save}>
            {busy ? t('جاري الرفع…', 'Envoi…') : t('رفع', 'Envoyer')}
          </button>
        </>
      }
    >
      <Field label={t('نوع الوثيقة', 'Type de document')} required>
        <select className="adz-input" value={type} onChange={(e) => setType(e.target.value)}>
          {Object.keys(DOCUMENT_TYPE_LABELS).map((c) => (
            <option key={c} value={c}>
              {DOCUMENT_TYPE_LABELS[c][lang]}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('المصدر', 'Source')} required>
        <select className="adz-input" value={source} onChange={(e) => setSource(e.target.value)}>
          {ADMIN_DOCUMENT_SOURCES.map((c) => (
            <option key={c} value={c}>
              {DOCUMENT_SOURCE_LABELS[c][lang]}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('الملف', 'Fichier')} required hint="PDF, JPG, PNG — 10 Mo max">
        <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="adz-input pt-2.5" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </Field>
      <p className="text-xs text-slate">{t('تُحفظ كوثيقة جديدة ولا تستبدل أي وثيقة أصلية.', 'Enregistré comme nouveau document ; aucun original n’est remplacé.')}</p>
    </Modal>
  );
}

/* ---------------------------------------------------------------- document viewer (ADM-07 screen) */
export function DocumentViewer({ doc, version, onClose }: { doc: { id: string; name: string } | null; version: DocVersion | null; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [view, setView] = useState<{ url: string; type: string } | null>(null);
  useEffect(() => {
    setView(null);
    if (!doc || !version || version.scanStatus !== 'CLEAN') return;
    let url = '';
    api
      .blobUrl(`/admin/documents/${doc.id}/versions/${version.id}/content?disposition=inline`)
      .then((v) => {
        url = v.url;
        setView(v);
      })
      .catch((e) => toast.error(e));
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.id, version?.id]);
  if (!doc || !version) return null;
  return (
    <Modal open onClose={onClose} title={version.filename} wide>
      {view ? (
        view.type === 'application/pdf' ? (
          <iframe title={version.filename} src={view.url} className="h-[70vh] w-full rounded border border-line" />
        ) : (
          <img src={view.url} alt={version.filename} className="mx-auto max-h-[70vh]" />
        )
      ) : (
        <p className="p-8 text-center text-slate">{t('جاري التحميل…', 'Chargement…')}</p>
      )}
      <p className="mt-3 text-xs text-slate">{t('كل عرض وتنزيل مسجل في سجل التدقيق.', 'Chaque consultation et téléchargement est enregistré.')}</p>
    </Modal>
  );
}

/* ---------------------------------------------------------------- confirm with reason (link/unlink/not-duplicate) */
export function ReasonModal({ open, onClose, title, description, confirmLabel, onConfirm, danger }: { open: boolean; onClose: () => void; title: string; description?: string; confirmLabel: string; onConfirm: (reason: string) => Promise<void>; danger?: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setReason('');
  }, [open]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button className="adz-btn adz-btn-outline" onClick={onClose}>
            {t('إلغاء', 'Annuler')}
          </button>
          <button
            className={`adz-btn ${danger ? 'adz-btn-danger' : 'adz-btn-primary'}`}
            disabled={reason.trim().length < 3 || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm(reason.trim());
                onClose();
              } catch (e) {
                toast.error(e);
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      {description && <p className="mb-4 text-sm text-slate">{description}</p>}
      <Field label={t('السبب', 'Motif')} required>
        <textarea className="adz-input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </Field>
    </Modal>
  );
}

/* ---------------------------------------------------------------- anonymization (ADM-12, double confirmation) */
export function AnonymizeModal({ open, onClose, detail, scope, onDone }: { open: boolean; onClose: () => void; detail: Detail; scope: 'SUBMISSION' | 'PERSON'; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState('');
  const [override, setOverride] = useState('');
  const [needOverride, setNeedOverride] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setStep(1);
      setReason('');
      setConfirm('');
      setOverride('');
      setNeedOverride(false);
    }
  }, [open]);
  const expected = scope === 'SUBMISSION' ? detail.reference : detail.person.fullName;
  const run = async () => {
    setBusy(true);
    try {
      const body = scope === 'SUBMISSION' ? { reason, confirmReference: confirm, ...(override ? { legalRetentionOverride: override } : {}) } : { reason, confirmName: confirm, ...(override ? { legalRetentionOverride: override } : {}) };
      await api.post(scope === 'SUBMISSION' ? `/admin/submissions/${detail.id}/anonymize` : `/admin/people/${detail.person.id}/anonymize`, body);
      toast.ok(t('تم إخفاء الهوية.', 'Anonymisation effectuée.'));
      onDone();
      onClose();
    } catch (e) {
      if ((e as { code?: string }).code === 'LEGAL_RETENTION') setNeedOverride(true);
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={scope === 'SUBMISSION' ? t('إخفاء هوية هذا الطلب', 'Anonymiser cette demande') : t('إخفاء هوية الشخص وكل طلباته', 'Anonymiser la personne et toutes ses demandes')}
      footer={
        <>
          <button className="adz-btn adz-btn-outline" onClick={onClose}>
            {t('إلغاء', 'Annuler')}
          </button>
          {step === 1 ? (
            <button className="adz-btn adz-btn-danger" disabled={reason.trim().length < 3} onClick={() => setStep(2)}>
              {t('متابعة', 'Continuer')}
            </button>
          ) : (
            <button className="adz-btn adz-btn-danger" disabled={confirm.trim() !== expected.trim() || busy || (needOverride && override.trim().length < 3)} onClick={run}>
              {t('إخفاء الهوية نهائيا', 'Anonymiser définitivement')}
            </button>
          )}
        </>
      }
    >
      <div className="mb-4 rounded-lg bg-[#FEE2E2] p-4 text-sm font-bold text-[#991B1B]">
        {t('عملية نهائية لا يمكن التراجع عنها. تُمحى المعطيات الشخصية (الاسم، الاتصال، النصوص، الوثائق) وتبقى الإحصائيات فقط.', 'Opération irréversible. Les données personnelles (nom, contacts, textes, documents) sont effacées ; seules les statistiques restent.')}
      </div>
      {step === 1 ? (
        <Field label={t('سبب الطلب (مثلا طلب من صاحب المعطيات)', 'Motif (ex. demande de la personne concernée)')} required>
          <textarea className="adz-input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        </Field>
      ) : (
        <>
          <Field label={scope === 'SUBMISSION' ? t('اكتب المرجع للتأكيد', 'Saisissez la référence pour confirmer') : t('اكتب الاسم الكامل للتأكيد', 'Saisissez le nom complet pour confirmer')} required hint={expected}>
            <input className="adz-input" value={confirm} onChange={(e) => setConfirm(e.target.value)} dir={scope === 'SUBMISSION' ? 'ltr' : undefined} />
          </Field>
          {needOverride && (
            <Field label={t('يوجد عقد موقّع: سبب تجاوز مدة الحفظ القانونية', 'Contrat signé présent : motif de dérogation à la conservation légale')} required>
              <textarea className="adz-input" rows={2} value={override} onChange={(e) => setOverride(e.target.value)} />
            </Field>
          )}
        </>
      )}
    </Modal>
  );
}

/* ---------------------------------------------------------------- contact corrections (docs/03 §3.7) */
export function CorrectionModal({ open, onClose, detail, onDone }: { open: boolean; onClose: () => void; detail: Detail; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const p = detail.person;
  const [v, setV] = useState({ fullName: p.fullName, email: p.email ?? '', phone: p.phone ?? '', whatsapp: p.whatsapp ?? '', city: p.city ?? '', reason: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setV({ fullName: p.fullName, email: p.email ?? '', phone: p.phone ?? '', whatsapp: p.whatsapp ?? '', city: p.city ?? '', reason: '' });
  }, [open, p]);
  const save = async () => {
    setBusy(true);
    try {
      await api.patch(`/admin/submissions/${detail.id}/contact-details`, {
        fullName: v.fullName,
        email: v.email,
        phone: v.phone,
        whatsapp: v.whatsapp || null,
        city: v.city,
        reason: v.reason,
        rowVersion: detail.rowVersion,
      });
      toast.ok(t('تم تسجيل التصحيح (الحالة لم تتغير).', 'Correction enregistrée (statut inchangé).'));
      onDone();
      onClose();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  const inp = (k: keyof typeof v, label: string, ltr = false) => (
    <Field label={label}>
      <input className="adz-input" dir={ltr ? 'ltr' : undefined} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </Field>
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('تصحيح بيانات الاتصال', 'Corriger les coordonnées')}
      footer={
        <>
          <button className="adz-btn adz-btn-outline" onClick={onClose}>
            {t('إلغاء', 'Annuler')}
          </button>
          <button className="adz-btn adz-btn-primary" disabled={v.reason.trim().length < 3 || busy} onClick={save}>
            {t('حفظ', 'Enregistrer')}
          </button>
        </>
      }
    >
      <p className="mb-4 text-sm text-slate">{t('بطلب من صاحب الطلب بعد التحقق من هويته. إذا غيّر التصحيح أساس قرار سابق، أعد فتح الطلب.', 'À la demande du demandeur, après vérification. Si la correction change la base d’une décision, rouvrez la demande.')}</p>
      {inp('fullName', t('الاسم واللقب', 'Nom et prénom'))}
      <div className="grid gap-3 sm:grid-cols-2">
        {inp('email', t('البريد الإلكتروني', 'E-mail'), true)}
        {inp('city', t('المدينة', 'Ville'))}
        {inp('phone', t('الهاتف (E.164)', 'Téléphone (E.164)'), true)}
        {inp('whatsapp', t('واتساب (E.164)', 'WhatsApp (E.164)'), true)}
      </div>
      <Field label={t('السبب', 'Motif')} required>
        <textarea className="adz-input" rows={2} value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} />
      </Field>
    </Modal>
  );
}
