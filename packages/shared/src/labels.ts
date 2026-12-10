import type { SubmissionStatus } from './enums';

export type Bilingual = { ar: string; fr: string };

export const STATUS_LABELS: Record<SubmissionStatus, Bilingual> = {
  NEW: { ar: 'جديد', fr: 'Nouveau' },
  UNDER_REVIEW: { ar: 'قيد الدراسة', fr: "En cours d'étude" },
  CONTACTED: { ar: 'تم الاتصال', fr: 'Contacté' },
  ACCEPTED: { ar: 'مقبول', fr: 'Accepté' },
  REJECTED: { ar: 'مرفوض', fr: 'Refusé' },
  COMPLETED: { ar: 'مكتمل', fr: 'Terminé' },
  WITHDRAWN: { ar: 'منسحب', fr: 'Retiré' },
};

/** Transition button labels (verb form). */
export const TRANSITION_ACTION_LABELS: Record<SubmissionStatus, Bilingual> = {
  NEW: { ar: 'جديد', fr: 'Nouveau' },
  UNDER_REVIEW: { ar: 'بدء الدراسة', fr: "Mettre à l'étude" },
  CONTACTED: { ar: 'تم الاتصال', fr: 'Marquer contacté' },
  ACCEPTED: { ar: 'قبول', fr: 'Accepter' },
  REJECTED: { ar: 'رفض', fr: 'Refuser' },
  COMPLETED: { ar: 'إكمال', fr: 'Terminer' },
  WITHDRAWN: { ar: 'تسجيل الانسحاب', fr: 'Marquer retiré' },
};

export const REASON_CODE_LABELS: Record<string, Bilingual> = {
  SPAM: { ar: 'رسالة مزعجة', fr: 'Spam' },
  DUPLICATE: { ar: 'طلب مكرر', fr: 'Doublon' },
  OUT_OF_SCOPE: { ar: 'خارج نطاق خدماتنا', fr: 'Hors périmètre' },
  NO_ANSWER: { ar: 'لا رد', fr: 'Sans réponse' },
  APPLICANT_DECLINED: { ar: 'تراجع صاحب الطلب', fr: 'Le demandeur a décliné' },
  NOT_ELIGIBLE: { ar: 'غير مؤهل', fr: 'Non éligible' },
  APPLICANT_REQUEST: { ar: 'بطلب من صاحب الطلب', fr: 'À la demande du demandeur' },
  REOPEN: { ar: 'إعادة فتح', fr: 'Réouverture' },
  OTHER: { ar: 'أخرى', fr: 'Autre' },
};

export const NOTE_CHANNEL_LABELS: Record<string, Bilingual> = {
  PHONE: { ar: 'هاتف', fr: 'Téléphone' },
  WHATSAPP: { ar: 'واتساب', fr: 'WhatsApp' },
  EMAIL: { ar: 'بريد إلكتروني', fr: 'E-mail' },
  MEETING: { ar: 'لقاء', fr: 'Rendez-vous' },
  VIDEO: { ar: 'مكالمة فيديو', fr: 'Visio' },
  OTHER: { ar: 'أخرى', fr: 'Autre' },
};

export const DOCUMENT_SOURCE_LABELS: Record<string, Bilingual> = {
  APPLICANT_UPLOAD: { ar: 'رفعه صاحب الطلب', fr: 'Envoyé par le demandeur' },
  ADMIN_EMAIL: { ar: 'عبر البريد الإلكتروني', fr: 'Reçu par e-mail' },
  ADMIN_WHATSAPP: { ar: 'عبر واتساب', fr: 'Reçu par WhatsApp' },
  ADMIN_IN_PERSON: { ar: 'تسليم مباشر', fr: 'Remis en main propre' },
  ADMIN_OTHER: { ar: 'مصدر آخر', fr: 'Autre source' },
};

export const DOCUMENT_TYPE_LABELS: Record<string, Bilingual> = {
  CV: { ar: 'سيرة ذاتية', fr: 'CV' },
  BUSINESS_PLAN: { ar: 'مخطط أعمال', fr: 'Business plan' },
  FEASIBILITY_STUDY: { ar: 'دراسة جدوى', fr: 'Étude de faisabilité' },
  TRAINING_PROGRAM: { ar: 'برنامج تكوين', fr: 'Programme de formation' },
  PORTFOLIO: { ar: 'ملف أعمال', fr: 'Portfolio' },
  COMPANY_DOCUMENT: { ar: 'وثيقة المؤسسة', fr: "Document d'entreprise" },
  SIGNED_CONTRACT: { ar: 'عقد موقّع', fr: 'Contrat signé' },
  OTHER: { ar: 'أخرى', fr: 'Autre' },
};

export const SCAN_STATUS_LABELS: Record<string, Bilingual> = {
  PENDING_SCAN: { ar: 'قيد الفحص', fr: 'Analyse en cours' },
  CLEAN: { ar: 'سليم', fr: 'Sain' },
  INFECTED: { ar: 'ملف مصاب', fr: 'Infecté' },
  SCAN_ERROR: { ar: 'فشل الفحص', fr: "Échec de l'analyse" },
};

export const FORM_STATUS_LABELS: Record<string, Bilingual> = {
  DRAFT: { ar: 'مسودة', fr: 'Brouillon' },
  PUBLISHED: { ar: 'منشور', fr: 'Publié' },
  DISABLED: { ar: 'معطّل', fr: 'Désactivé' },
  ARCHIVED: { ar: 'مؤرشف', fr: 'Archivé' },
};

export const ERROR_MESSAGES: Record<string, Bilingual> = {
  VALIDATION_FAILED: { ar: 'بعض الحقول غير صالحة.', fr: 'Certains champs sont invalides.' },
  FORM_VERSION_OUTDATED: {
    ar: 'تم تحديث هذا النموذج — يرجى مراجعة الأسئلة الجديدة.',
    fr: 'Ce formulaire a été mis à jour — veuillez revoir les nouvelles questions.',
  },
  FORM_NOT_AVAILABLE: { ar: 'هذا النموذج غير متاح حاليا.', fr: "Ce formulaire n'est pas disponible." },
  ROW_VERSION_CONFLICT: {
    ar: 'تم تعديل هذا العنصر من طرف مشرف آخر. أعد التحميل.',
    fr: 'Cet élément a été modifié par un autre administrateur. Rechargez.',
  },
  IDEMPOTENCY_IN_PROGRESS: { ar: 'جاري معالجة طلبك…', fr: 'Votre demande est en cours de traitement…' },
  IDEMPOTENCY_KEY_REUSED: { ar: 'تعارض في الإرسال. أعد تحميل الصفحة.', fr: "Conflit d'envoi. Rechargez la page." },
  SUBMISSION_INVALID_TRANSITION: { ar: 'تغيير الحالة غير مسموح.', fr: 'Changement de statut non autorisé.' },
  REASON_REQUIRED: { ar: 'السبب إجباري.', fr: 'Le motif est obligatoire.' },
  INTERVIEW_CONFIRMATION_REQUIRED: {
    ar: 'يجب تأكيد إجراء المقابلة وتاريخها قبل القبول.',
    fr: "Confirmez l'entretien et sa date avant d'accepter.",
  },
  CATEGORY_HIDDEN: { ar: 'هذه الفئة مخفية حاليا.', fr: 'Cette catégorie est actuellement masquée.' },
  CATEGORY_CODE_TAKEN: { ar: 'هذا الرمز مستعمل.', fr: 'Ce code existe déjà.' },
  CATEGORY_ALREADY_PUBLISHED: {
    ar: 'نُشر نموذج هذه الفئة من قبل: لا يمكن حذفها، قم بأرشفتها.',
    fr: 'Le formulaire a déjà été publié : archivez-le au lieu de le supprimer.',
  },
  FORM_NOT_PUBLISHABLE: { ar: 'لا يمكن نشر هذا النموذج.', fr: 'Ce formulaire ne peut pas être publié.' },
  UPLOAD_TOKEN_INVALID: { ar: 'ملف غير صالح أو منتهي الصلاحية.', fr: 'Fichier invalide ou expiré.' },
  PERMISSION_DENIED: { ar: 'ليست لديك صلاحية.', fr: "Vous n'avez pas l'autorisation." },
  DOCUMENT_NOT_AVAILABLE: {
    ar: 'الوثيقة غير متاحة (قيد الفحص أو مصابة).',
    fr: 'Document indisponible (analyse en cours ou infecté).',
  },
  PAGE_LOCKED: { ar: 'هذه الصفحة قيد التعديل من مشرف آخر.', fr: 'Cette page est en cours de modification.' },
  FORM_LOCKED_FIELD_CHANGED: {
    ar: 'لا يمكن حذف أو تغيير نوع حقل مقفل.',
    fr: 'Un champ verrouillé ne peut pas être supprimé ou modifié.',
  },
  CONTENT_NOT_ALLOWED: { ar: 'محتوى غير مسموح.', fr: 'Contenu non autorisé.' },
  RATE_LIMITED: { ar: 'محاولات كثيرة. حاول لاحقا.', fr: 'Trop de tentatives. Réessayez plus tard.' },
  ANTI_SPAM_FAILED: { ar: 'تعذر التحقق. حاول مرة أخرى.', fr: 'Vérification échouée. Réessayez.' },
  UPLOAD_REJECTED: {
    ar: 'نوع الملف أو حجمه غير مقبول (PDF، JPG، PNG — 10 ميغابايت كحد أقصى).',
    fr: 'Type ou taille de fichier refusé (PDF, JPG, PNG — 10 Mo max).',
  },
  NOT_FOUND: { ar: 'غير موجود.', fr: 'Introuvable.' },
  UNAUTHENTICATED: { ar: 'انتهت الجلسة.', fr: 'Session expirée.' },
  INTERNAL_ERROR: { ar: 'حدث خطأ غير متوقع.', fr: 'Une erreur inattendue est survenue.' },
  CONFLICT: { ar: 'تعارض.', fr: 'Conflit.' },
  ACCOUNT_EXISTS: { ar: 'اسم المستخدم أو البريد مستعمل من قبل.', fr: 'Identifiant ou e-mail déjà utilisé.' },
  NAME_INVALID_CHARACTER: { ar: 'الاسم يحتوي على رموز غير مسموحة (مثل الأقواس أو < > & " $ % !).', fr: 'Le nom contient des caractères non autorisés (parenthèses, < > & " $ % !…).' },
  ACCOUNTS_NOT_CONFIGURED: { ar: 'إدارة الحسابات غير مهيأة على الخادم.', fr: 'La gestion des comptes n’est pas configurée sur le serveur.' },
};
