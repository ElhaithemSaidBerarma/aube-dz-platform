import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Repeat, FilePlus, Upload, Printer, AlertTriangle, Info, Eye, Download, RotateCw, ShieldAlert, Pencil, UserX } from 'lucide-react';
import { StatusBadge, formatDate } from '@aube/ui';
import { DOCUMENT_SOURCE_LABELS, NOTE_CHANNEL_LABELS, REASON_CODE_LABELS, SCAN_STATUS_LABELS, STATUS_LABELS, type SubmissionStatus } from '@aube/shared';
import { formatAnswer, type RefLists } from '@aube/forms/react';
import { isFieldVisible } from '@aube/forms';
import { api } from '../lib/api';
import { pickName, useI18n } from '../lib/i18n';
import { useAdmins, useMe, useReference } from '../lib/me';
import { actionLabel } from '../lib/audit-labels';
import { Badge, Empty, ErrorState, Loading, Tabs, useToast } from '../components/ui';
import { AnonymizeModal, CorrectionModal, DocumentViewer, NoteModal, ReasonModal, StatusModal, UploadModal } from './detail-modals';
import type { Detail, DocVersion, Duplicates, NoteRow } from './detail-types';

type Tab = 'overview' | 'form' | 'documents' | 'notes' | 'history';

export function SubmissionDetail() {
  const { id } = useParams();
  const { lang, t } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const me = useMe();
  const can = (p: string) => !!me.data?.permissions.includes(p as never);
  const [tab, setTab] = useState<Tab>('overview');
  const [modal, setModal] = useState<null | 'status' | 'note' | 'contact' | 'upload' | 'anonSub' | 'anonPerson' | 'correct'>(null);
  const [editNote, setEditNote] = useState<NoteRow | null>(null);
  const [viewer, setViewer] = useState<{ doc: { id: string; name: string }; version: DocVersion } | null>(null);
  const [showAllDups, setShowAllDups] = useState(false);
  const [dup, setDup] = useState<null | { kind: 'link' | 'separate' | 'unlink'; targetId?: string }>(null);

  const detail = useQuery({ queryKey: ['submission', id], queryFn: () => api.get<Detail>(`/admin/submissions/${id}`), refetchInterval: (q) => (q.state.data?.documents.some((d) => d.versions.some((v) => v.scanStatus === 'PENDING_SCAN')) ? 10_000 : false) });
  const notes = useQuery({ queryKey: ['notes', id], queryFn: () => api.get<NoteRow[]>(`/admin/submissions/${id}/notes`) });
  const history = useQuery({ queryKey: ['history', id], queryFn: () => api.get<{ statuses: Array<{ id: string; fromStatus: SubmissionStatus | null; toStatus: SubmissionStatus; reasonCode: string | null; reason: string | null; interviewConfirmed: boolean; interviewHeldOn: string | null; by: string | null; at: string }>; events: Array<{ id: string; action: string; by: string | null; at: string; actorType: string }> }>(`/admin/submissions/${id}/history`), enabled: tab === 'history' });
  const dups = useQuery({ queryKey: ['dups', id], queryFn: () => api.get<Duplicates>(`/admin/submissions/${id}/possible-duplicates`) });
  const admins = useAdmins();
  const countries = useReference('countries');
  const wilayas = useReference('wilayas');
  const sectors = useReference('sectors');
  const services = useReference('services');

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['submission', id] });
    void qc.invalidateQueries({ queryKey: ['notes', id] });
    void qc.invalidateQueries({ queryKey: ['history', id] });
    void qc.invalidateQueries({ queryKey: ['dups', id] });
    void qc.invalidateQueries({ queryKey: ['submissions'] });
  };

  if (detail.isLoading) return <Loading />;
  if (detail.error || !detail.data) return <ErrorState error={detail.error} retry={() => detail.refetch()} />;
  const d = detail.data;
  const refs: RefLists = { countries: countries.data ?? [], wilayas: wilayas.data ?? [], sectors: sectors.data ?? [], services: services.data ?? [] };
  const anonymized = !!d.anonymizedAt;

  const patch = async (path: string, body: object) => {
    try {
      await api.patch(`/admin/submissions/${d.id}/${path}`, { ...body, rowVersion: d.rowVersion });
      toast.ok();
      refresh();
    } catch (e) {
      toast.error(e);
      refresh();
    }
  };

  return (
    <div>
      {/* header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/submissions" className="flex items-center gap-1 text-sm font-bold text-indigo no-print">
            <ArrowRight size={16} className="ltr:rotate-180" /> {t('العودة إلى القائمة', 'Retour à la liste')}
          </Link>
          <h1 className="ltr text-2xl">{d.reference}</h1>
          <StatusBadge status={d.status} lang={lang} />
          <Badge tone="grey">{pickName(lang, d.category)}</Badge>
          {anonymized && <Badge tone="red">{t('مجهول الهوية', 'Anonymisée')}</Badge>}
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          {can('submissions.decide') && !anonymized && (
            <button className="adz-btn adz-btn-primary" onClick={() => setModal('status')}>
              <Repeat size={16} /> {t('تغيير الحالة', 'Changer le statut')}
            </button>
          )}
          {can('submissions.update') && (
            <button className="adz-btn adz-btn-outline" onClick={() => setModal('note')}>
              <FilePlus size={16} /> {t('إضافة ملاحظة', 'Ajouter une note')}
            </button>
          )}
          <button className="adz-btn adz-btn-outline" onClick={() => window.print()} title={t('طباعة', 'Imprimer')}>
            <Printer size={16} />
          </button>
        </div>
      </div>

      {(d.status === 'ACCEPTED' || d.status === 'COMPLETED') && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-line bg-indigo-soft p-3 text-sm font-bold text-indigo">
          <Info size={16} /> {t('مقبول ≠ توقيع العقد — القبول الإداري لا يعني توقيع عقد ولا أي تمويل.', 'Accepté ≠ contrat signé — l’acceptation administrative n’implique ni contrat ni financement.')}
        </div>
      )}
      {d.category.hidden && <div className="mb-4 rounded-lg bg-[#FEF3C7] p-3 text-sm font-bold text-[#92400E]">{t('فئة مخفية — في انتظار المصادقة القانونية.', 'Catégorie masquée — validation juridique en attente.')}</div>}
      {!!dups.data?.people.length && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FCD34D] bg-[#FEF3C7] p-3 text-sm font-bold text-[#92400E]">
          <span className="flex items-center gap-2">
            <AlertTriangle size={16} /> {t('تنبيه: تم رصد ملف محتمل التطابق (نفس البريد أو الهاتف أو الاسم).', 'Attention : doublon possible détecté (même e-mail, téléphone ou nom).')}
          </span>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="adz-card min-w-0">
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'overview', label: t('نظرة عامة', 'Aperçu') },
              { id: 'form', label: t('بيانات النموذج', 'Données du formulaire') },
              { id: 'documents', label: `${t('الوثائق', 'Documents')} (${d.documents.length})` },
              { id: 'notes', label: `${t('الملاحظات والاتصالات', 'Notes & contacts')} (${notes.data?.length ?? 0})` },
              { id: 'history', label: t('السجل', 'Historique') },
            ]}
          />
          <div className="p-5">
            {tab === 'overview' && (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg bg-mist p-4">
                  <p className="text-xs text-slate">{t('مقدم الطلب', 'Demandeur')}</p>
                  <p className="mt-1 text-lg font-extrabold text-indigo">{d.person.fullName}</p>
                  <p className="text-sm text-slate">
                    {d.applicantType === 'ORGANIZATION' ? t('مؤسسة', 'Entreprise') : t('شخص', 'Particulier')} — {pickName(lang, d.person.country)}
                    {d.person.wilaya && ` — ${pickName(lang, d.person.wilaya)}`}
                    {d.person.city && ` — ${d.person.city}`}
                  </p>
                  {d.organization && (
                    <p className="mt-2 text-sm">
                      <strong>{d.organization.legalName}</strong> {d.organization.legalForm && `(${d.organization.legalForm})`} {d.organization.roleInOrganization && `— ${d.organization.roleInOrganization}`}
                    </p>
                  )}
                </div>
                <div className="rounded-lg bg-mist p-4">
                  <p className="text-xs text-slate">{t('بيانات التواصل', 'Coordonnées')}</p>
                  <p className="ltr mt-1 text-start font-bold">{d.person.phone ?? '—'}</p>
                  {d.person.whatsapp && d.person.whatsapp !== d.person.phone && <p className="ltr text-start text-sm">WhatsApp: {d.person.whatsapp}</p>}
                  <p className="ltr text-start text-sm text-indigo">{d.person.email ?? '—'}</p>
                  <p className="mt-2 text-xs text-slate">
                    {t('اللغة', 'Langue')}: <strong>{d.person.preferredLanguage}</strong> · {t('الوسيلة المفضلة', 'Canal préféré')}: <strong>{d.person.preferredChannel && (NOTE_CHANNEL_LABELS[d.person.preferredChannel]?.[lang] ?? d.person.preferredChannel)}</strong>
                  </p>
                  {can('submissions.update') && !anonymized && (
                    <button className="mt-2 flex items-center gap-1 text-xs font-bold text-turquoise-text underline no-print" onClick={() => setModal('correct')}>
                      <Pencil size={12} /> {t('تصحيح بطلب من صاحب الطلب', 'Corriger à la demande du demandeur')}
                    </button>
                  )}
                </div>
                <div className="md:col-span-2 grid gap-3 text-sm sm:grid-cols-3">
                  <Info2 label={t('تاريخ الإيداع', 'Date de dépôt')} value={formatDate(d.submittedAt, true)} ltr />
                  <Info2 label={t('لغة الإيداع', 'Langue du dépôt')} value={d.language} />
                  <Info2 label={t('نسخة النموذج', 'Version du formulaire')} value={`v${d.formVersion.versionNo}`} ltr />
                  {d.closedAt && <Info2 label={t('تاريخ الغلق', 'Clôture')} value={formatDate(d.closedAt)} ltr />}
                  {d.howDidYouHear && <Info2 label={t('كيف عرفنا', 'Connu via')} value={d.howDidYouHear} />}
                </div>
                {d.emails.length > 0 && (
                  <div className="md:col-span-2">
                    <p className="mb-2 text-xs font-bold text-slate">{t('الرسائل الإلكترونية', 'E-mails')}</p>
                    <div className="flex flex-wrap gap-2">
                      {d.emails.map((e) => (
                        <Badge key={e.id} tone={e.status === 'SENT' ? 'green' : e.status === 'FAILED' ? 'red' : 'amber'}>
                          {e.template === 'SUBMISSION_RECEIVED' ? t('تأكيد الاستلام', 'Accusé de réception') : t('إشعار داخلي', 'Notification interne')}: {e.status}
                          {e.status === 'FAILED' && ` (${e.attempts})`}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'form' && (
              <div>
                <p className="mb-3 text-xs text-slate">
                  {t('معروض بتسميات نسخة النموذج المستعملة', 'Affiché avec les libellés de la version utilisée')} (v{d.formVersion.versionNo})
                </p>
                {d.formVersion.definition.steps.map((s) => {
                  const fields = d.formVersion.definition.fields.filter((f) => f.step === s.id && f.role !== 'core' && f.type !== 'info' && f.type !== 'file_upload' && f.type !== 'consent' && (d.answers[f.key] !== undefined || isFieldVisible(f, d.answers as never, d.formVersion.definition)));
                  if (!fields.length) return null;
                  return (
                    <div key={s.id} className="mb-5 rounded-lg border border-line">
                      <h3 className="border-b border-line bg-mist px-4 py-2 text-base">{lang === 'ar' ? s.title.ar : s.title.fr}</h3>
                      <dl className="divide-y divide-line">
                        {fields.map((f) => (
                          <div key={f.key} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[200px_minmax(0,1fr)]">
                            <dt className="text-sm text-slate">
                              {lang === 'ar' ? f.label.ar : f.label.fr}
                              {f.retired && <span className="ms-1 text-xs">({t('سؤال متقاعد', 'question retirée')})</span>}
                            </dt>
                            <dd className="min-w-0 whitespace-pre-wrap text-sm font-bold leading-7 text-night [overflow-wrap:anywhere]">{formatAnswer(f, d.answers[f.key] as never, lang, refs)}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  );
                })}
                {anonymized && <p className="text-sm text-slate">{t('تم حذف الإجابات النصية بسبب إخفاء الهوية.', 'Les réponses textuelles ont été supprimées (anonymisation).')}</p>}
              </div>
            )}

            {tab === 'documents' && (
              <div>
                <div className="mb-4 flex justify-end no-print">
                  {can('documents.upload') && !anonymized && (
                    <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => setModal('upload')}>
                      <Upload size={14} /> {t('رفع وثيقة', 'Ajouter un document')}
                    </button>
                  )}
                </div>
                {!d.documents.length ? (
                  <Empty text={t('لا توجد وثائق.', 'Aucun document.')} />
                ) : (
                  <ul className="space-y-3">
                    {d.documents.map((doc) =>
                      doc.versions.map((v) => (
                        <li key={v.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line p-3">
                          <div className="min-w-0 flex-1">
                            <p className="ltr truncate text-start font-bold text-night">{v.filename}</p>
                            <p className="text-xs text-slate">
                              {pickName(lang, doc.documentType)} · {DOCUMENT_SOURCE_LABELS[v.source]?.[lang]} · <span className="ltr">{(v.size / 1024).toFixed(0)} KB</span> · <span className="ltr">{formatDate(v.createdAt, true)}</span>
                              {v.uploadedBy && ` · ${v.uploadedBy}`}
                            </p>
                          </div>
                          <Badge tone={v.scanStatus === 'CLEAN' ? 'green' : v.scanStatus === 'INFECTED' ? 'red' : v.scanStatus === 'SCAN_ERROR' ? 'amber' : 'indigo'}>
                            {SCAN_STATUS_LABELS[v.scanStatus][lang]}
                            {v.threat && ` — ${v.threat}`}
                          </Badge>
                          {v.scanStatus === 'CLEAN' && !v.deleted && can('documents.read') && (
                            <>
                              <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => setViewer({ doc: { id: doc.id, name: v.filename }, version: v })}>
                                <Eye size={14} /> {t('عرض', 'Voir')}
                              </button>
                              <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => api.download('GET', `/admin/documents/${doc.id}/versions/${v.id}/content`, undefined, v.filename).catch(toast.error)}>
                                <Download size={14} /> {t('تنزيل', 'Télécharger')}
                              </button>
                            </>
                          )}
                          {v.scanStatus === 'SCAN_ERROR' && can('documents.upload') && (
                            <button
                              className="adz-btn adz-btn-outline adz-btn-sm"
                              onClick={() =>
                                api
                                  .post(`/admin/documents/${doc.id}/versions/${v.id}/rescan`)
                                  .then(() => {
                                    toast.ok();
                                    refresh();
                                  })
                                  .catch(toast.error)
                              }
                            >
                              <RotateCw size={14} /> {t('إعادة الفحص', 'Relancer l’analyse')}
                            </button>
                          )}
                          {v.scanStatus === 'INFECTED' && <p className="w-full text-xs text-danger">{t('تم حذف الملف. اطلب من صاحب الطلب ملفا جديدا.', 'Fichier supprimé. Demandez un nouveau fichier au demandeur.')}</p>}
                          {v.scanStatus === 'PENDING_SCAN' && <p className="w-full text-xs text-slate">{t('لا يمكن فتح الملف قبل انتهاء الفحص.', 'Le fichier ne peut pas être ouvert avant la fin de l’analyse.')}</p>}
                        </li>
                      )),
                    )}
                  </ul>
                )}
              </div>
            )}

            {tab === 'notes' && (
              <div>
                <div className="mb-4 flex flex-wrap justify-end gap-2 no-print">
                  {can('submissions.update') && (
                    <>
                      <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => setModal('contact')}>
                        {t('ملاحظة اتصال', 'Note de contact')}
                      </button>
                      <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => setModal('note')}>
                        {t('ملاحظة داخلية', 'Note interne')}
                      </button>
                    </>
                  )}
                </div>
                {notes.isLoading ? (
                  <Loading />
                ) : !notes.data?.length ? (
                  <Empty text={t('لا توجد ملاحظات بعد.', 'Aucune note pour le moment.')} />
                ) : (
                  <ul className="space-y-3">
                    {notes.data.map((n) => (
                      <li key={n.id} className={`rounded-lg border p-4 ${n.kind === 'CONTACT' ? 'border-turquoise/40 bg-turquoise-soft/40' : 'border-line'}`}>
                        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate">
                          <Badge tone={n.kind === 'CONTACT' ? 'turquoise' : 'indigo'}>{n.kind === 'CONTACT' ? t('اتصال', 'Contact') : t('ملاحظة', 'Note')}</Badge>
                          {n.kind === 'CONTACT' && n.current.contactChannel && (
                            <span className="font-bold">
                              {NOTE_CHANNEL_LABELS[n.current.contactChannel][lang]} · {n.current.contactDirection === 'OUTGOING' ? t('صادر', 'sortant') : t('وارد', 'entrant')} · <span className="ltr">{formatDate(n.current.occurredAt, true)}</span>
                            </span>
                          )}
                          <span className="ms-auto">
                            {n.createdBy} · <span className="ltr">{formatDate(n.createdAt, true)}</span>
                            {n.versions.length > 1 && ` · ${t('معدلة', 'modifiée')} (v${n.current.versionNo})`}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap text-sm leading-7 text-night [overflow-wrap:anywhere]">{n.current.body}</p>
                        <div className="mt-2 flex gap-3 no-print">
                          {can('submissions.update') && !anonymized && (
                            <button className="text-xs font-bold text-turquoise-text underline" onClick={() => setEditNote(n)}>
                              {t('تعديل', 'Modifier')}
                            </button>
                          )}
                          {n.versions.length > 1 && (
                            <details className="text-xs">
                              <summary className="cursor-pointer font-bold text-slate">{t('النسخ السابقة', 'Versions précédentes')}</summary>
                              <ul className="mt-2 space-y-2">
                                {n.versions.slice(1).map((v) => (
                                  <li key={v.versionNo} className="rounded bg-mist p-2">
                                    <span className="text-slate">
                                      v{v.versionNo} — {v.author} — <span className="ltr">{formatDate(v.createdAt, true)}</span>
                                    </span>
                                    <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{v.body}</p>
                                  </li>
                                ))}
                              </ul>
                            </details>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {tab === 'history' && (
              <div>
                {history.isLoading ? (
                  <Loading />
                ) : (
                  <>
                    <h3 className="mb-3 text-base">{t('تاريخ الحالات', 'Historique des statuts')}</h3>
                    <ol className="mb-6 space-y-2">
                      {history.data?.statuses.map((h) => (
                        <li key={h.id} className="rounded-lg border border-line p-3 text-sm">
                          <div className="flex flex-wrap items-center gap-2">
                            {h.fromStatus && <StatusBadge status={h.fromStatus} lang={lang} />}
                            {h.fromStatus && <span>←</span>}
                            <StatusBadge status={h.toStatus} lang={lang} />
                            <span className="ms-auto text-xs text-slate">
                              {h.by ?? t('النظام / الموقع', 'Système / site')} · <span className="ltr">{formatDate(h.at, true)}</span>
                            </span>
                          </div>
                          {(h.reasonCode || h.reason) && (
                            <p className="mt-2 text-slate">
                              {h.reasonCode && <strong>{REASON_CODE_LABELS[h.reasonCode]?.[lang]}: </strong>}
                              {h.reason}
                            </p>
                          )}
                          {h.interviewConfirmed && (
                            <p className="mt-1 text-xs font-bold text-turquoise-text">
                              {t('تمت المقابلة بتاريخ', 'Entretien réalisé le')} <span className="ltr">{formatDate(h.interviewHeldOn)}</span>
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                    <h3 className="mb-3 text-base">{t('النشاط الإداري', 'Activité administrative')}</h3>
                    <ul className="divide-y divide-line text-sm">
                      {history.data?.events.map((e) => (
                        <li key={e.id} className="flex justify-between gap-3 py-2">
                          <span>
                            {actionLabel(e.action, lang)} <span className="text-slate">— {e.by ?? (e.actorType === 'PUBLIC' ? t('الموقع', 'site public') : t('النظام', 'système'))}</span>
                          </span>
                          <span className="ltr shrink-0 text-xs text-slate">{formatDate(e.at, true)}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* side panels */}
        <div className="no-print space-y-5 xl:sticky xl:top-[88px] xl:max-h-[calc(100vh-108px)] xl:overflow-y-auto xl:pe-1">
          <section className="adz-card p-5">
            <h2 className="mb-4 text-lg">{t('إدارة الملف', 'Gestion du dossier')}</h2>
            <label className="mb-4 block">
              <span className="adz-label">{t('المسؤول المعين', 'Responsable assigné')}</span>
              <select className="adz-input" disabled={!can('submissions.update') || anonymized} value={d.assignedAdmin?.id ?? ''} onChange={(e) => void patch('assignment', { assignedAdminId: e.target.value || null })}>
                <option value="">{t('غير معين', 'Non assigné')}</option>
                {admins.data?.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.displayName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="adz-label">{t('تاريخ المتابعة القادمة', 'Prochaine date de suivi')}</span>
              <input type="date" className="adz-input" disabled={!can('submissions.update') || anonymized} value={d.followUpAt?.slice(0, 10) ?? ''} onChange={(e) => void patch('follow-up', { followUpAt: e.target.value || null })} />
            </label>
          </section>

          <section className="adz-card p-5">
            <h2 className="mb-3 text-lg">
              {t('التطابقات المحتملة', 'Doublons possibles')} (<span className="ltr">{dups.data?.people.length ?? 0}</span>)
            </h2>
            {(showAllDups ? dups.data?.people : dups.data?.people.slice(0, 3))?.map((p) => (
              <div key={p.id} className="mb-3 rounded-lg border border-line p-3">
                <p className="font-bold">{p.fullName}</p>
                <p className="ltr text-xs text-slate">
                  {p.email} · {p.phone}
                </p>
                <p className="mt-1 text-xs text-[#92400E]">{p.reasons.map((r) => (r === 'EMAIL' ? t('نفس البريد', 'même e-mail') : r === 'PHONE' ? t('نفس الهاتف', 'même téléphone') : t('نفس الاسم والمكان', 'même nom et lieu'))).join(' · ')}</p>
                <ul className="mt-2 space-y-1 text-xs">
                  {p.submissions.slice(0, 3).map((s) => (
                    <li key={s.id}>
                      <Link className="ltr font-bold text-indigo" to={`/submissions/${s.id}`}>
                        {s.reference}
                      </Link>{' '}
                      · {pickName(lang, s.category)} · {STATUS_LABELS[s.status][lang]}
                    </li>
                  ))}
                  {p.submissions.length > 3 && <li className="text-slate">+{p.submissions.length - 3}</li>}
                </ul>
                {can('submissions.update') && !anonymized && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="adz-btn adz-btn-primary adz-btn-sm" onClick={() => setDup({ kind: 'link', targetId: p.id })}>
                      {t('ربط كشخص واحد', 'Lier (même personne)')}
                    </button>
                    <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => setDup({ kind: 'separate', targetId: p.id })}>
                      {t('إبقاء منفصلا', 'Garder séparés')}
                    </button>
                  </div>
                )}
              </div>
            ))}
            {(dups.data?.people.length ?? 0) > 3 && (
              <button className="mb-2 w-full rounded-lg border border-dashed border-line py-2 text-sm font-bold text-turquoise-text hover:bg-mist" onClick={() => setShowAllDups((v) => !v)}>
                {showAllDups ? t('عرض أقل', 'Afficher moins') : `${t('عرض الكل', 'Tout afficher')} (${dups.data!.people.length})`}
              </button>
            )}
            {!dups.data?.people.length && <p className="text-sm text-slate">{t('لا توجد تطابقات محتملة.', 'Aucun doublon possible.')}</p>}
            {d.person.mergedIntoPersonId === null && dups.data?.activeMerges.find((m) => m.targetPersonId === d.person.id) && (
              <p className="mt-2 text-xs text-slate">{t('يحتوي هذا الشخص على ملفات مرتبطة.', 'Cette personne regroupe des dossiers liés.')}</p>
            )}
            {dups.data?.activeMerges
              .filter((m) => m.targetPersonId === d.person.id)
              .map((m) => (
                <button key={m.id} className="mt-2 text-xs font-bold text-turquoise-text underline" onClick={() => setDup({ kind: 'unlink', targetId: m.sourcePersonId })}>
                  {t('إلغاء ربط سابق', 'Annuler une liaison')} (<span className="ltr">{formatDate(m.mergedAt)}</span>)
                </button>
              ))}
            {!!dups.data?.organizations.length && (
              <div className="mt-3 rounded-lg bg-mist p-3 text-xs">
                <p className="font-bold">{t('مؤسسات بنفس الاسم (للعلم فقط):', 'Entreprises au même nom (information) :')}</p>
                {dups.data.organizations.map((o) => (
                  <p key={o.id}>
                    {o.legalName} — <span className="ltr">{o.submissions}</span> {t('طلبات', 'demandes')}
                  </p>
                ))}
              </div>
            )}
          </section>

          {can('privacy.anonymize') && !anonymized && (
            <section className="adz-card border-[#FCA5A5] p-5">
              <h2 className="mb-3 flex items-center gap-2 text-lg text-danger">
                <ShieldAlert size={18} /> {t('حماية المعطيات', 'Protection des données')}
              </h2>
              <p className="mb-3 text-xs text-slate">{t('بطلب مبرر أو عند انتهاء مدة الحفظ. عملية نهائية.', 'Sur demande justifiée ou en fin de conservation. Irréversible.')}</p>
              <div className="flex flex-col gap-2">
                <button className="adz-btn adz-btn-outline adz-btn-sm text-danger" onClick={() => setModal('anonSub')}>
                  <UserX size={14} /> {t('إخفاء هوية هذا الطلب', 'Anonymiser cette demande')}
                </button>
                {!d.person.isPlaceholder && (
                  <button className="adz-btn adz-btn-outline adz-btn-sm text-danger" onClick={() => setModal('anonPerson')}>
                    <UserX size={14} /> {t('إخفاء هوية الشخص وكل طلباته', 'Anonymiser la personne')}
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      <StatusModal open={modal === 'status'} onClose={() => setModal(null)} detail={d} onDone={refresh} />
      <NoteModal open={modal === 'note' || modal === 'contact' || !!editNote} onClose={() => (setModal(null), setEditNote(null))} submissionId={d.id} kind={modal === 'contact' ? 'CONTACT' : 'NOTE'} editing={editNote} onDone={refresh} />
      <UploadModal open={modal === 'upload'} onClose={() => setModal(null)} submissionId={d.id} onDone={refresh} />
      <AnonymizeModal open={modal === 'anonSub'} onClose={() => setModal(null)} detail={d} scope="SUBMISSION" onDone={refresh} />
      <AnonymizeModal open={modal === 'anonPerson'} onClose={() => setModal(null)} detail={d} scope="PERSON" onDone={refresh} />
      <CorrectionModal open={modal === 'correct'} onClose={() => setModal(null)} detail={d} onDone={refresh} />
      <DocumentViewer doc={viewer?.doc ?? null} version={viewer?.version ?? null} onClose={() => setViewer(null)} />
      <ReasonModal
        open={!!dup}
        onClose={() => setDup(null)}
        title={dup?.kind === 'link' ? t('ربط بشخص موجود', 'Lier à une personne existante') : dup?.kind === 'unlink' ? t('إلغاء الربط', 'Annuler la liaison') : t('ليسا نفس الشخص', 'Pas la même personne')}
        description={
          dup?.kind === 'link'
            ? t('ستنقل طلبات هذا الشخص إلى السجل الموجود. يمكن التراجع لاحقا.', 'Les demandes de cette fiche seront rattachées à la personne existante. Réversible.')
            : dup?.kind === 'unlink'
              ? t('تعاد الطلبات المنقولة بالضبط إلى سجلها الأصلي.', 'Les demandes déplacées retournent exactement à leur fiche d’origine.')
              : t('لن يُقترح هذا الزوج مرة أخرى.', 'Cette paire ne sera plus proposée.')
        }
        confirmLabel={t('تأكيد', 'Confirmer')}
        onConfirm={async (reason) => {
          if (!dup?.targetId) return;
          if (dup.kind === 'link') await api.post(`/admin/people/${d.person.id}/link`, { targetPersonId: dup.targetId, reason });
          else if (dup.kind === 'unlink') await api.post(`/admin/people/${dup.targetId}/unlink`, { reason });
          else await api.post('/admin/people/not-duplicate', { personAId: d.person.id, personBId: dup.targetId, reason });
          toast.ok();
          refresh();
        }}
      />
    </div>
  );
}

function Info2({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="rounded-lg border border-line p-3">
      <p className="text-xs text-slate">{label}</p>
      <p className={`mt-1 font-bold ${ltr ? 'ltr text-start' : ''}`}>{value}</p>
    </div>
  );
}
