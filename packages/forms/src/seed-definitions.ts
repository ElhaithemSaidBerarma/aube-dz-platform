import { CONTACT_STEP, coreFields } from './core-fields';
import type { Bi, FieldOption, FormDefinition, FormField } from './types';

/** Initial published versions of the five built-in forms (docs/08 §8.2–8.7). */

const opt = (code: string, ar: string, fr: string, flag?: string): FieldOption => ({ code, label: { ar, fr }, ...(flag ? { flag } : {}) });
const bi = (ar: string, fr: string): Bi => ({ ar, fr });

const LANG_OPTIONS = [
  opt('AR', 'العربية', 'Arabe'),
  opt('FR', 'الفرنسية', 'Français'),
  opt('EN', 'الإنجليزية', 'Anglais'),
  opt('TZM', 'الأمازيغية', 'Tamazight'),
  opt('OTHER', 'أخرى', 'Autre'),
];
const AVAILABILITY = [
  opt('FULL_TIME', 'دوام كامل', 'Temps plein'),
  opt('PART_TIME', 'دوام جزئي', 'Temps partiel'),
  opt('ON_DEMAND', 'حسب الطلب', 'À la demande'),
];
const BUDGET = [
  opt('LT_1M', 'أقل من 1 مليون دج', 'Moins de 1 M DZD'),
  opt('1M_5M', 'من 1 إلى 5 ملايين دج', '1 à 5 M DZD'),
  opt('5M_20M', 'من 5 إلى 20 مليون دج', '5 à 20 M DZD'),
  opt('20M_100M', 'من 20 إلى 100 مليون دج', '20 à 100 M DZD'),
  opt('GT_100M', 'أكثر من 100 مليون دج', 'Plus de 100 M DZD'),
  opt('UNKNOWN', 'لا أعرف بعد', 'Je ne sais pas encore'),
];

function docsStep(slots: Array<{ key: string; type: string; ar: string; fr: string }>): { step: { id: string; title: Bi }; fields: FormField[] } {
  return {
    step: { id: 'documents', title: bi('الوثائق', 'Documents') },
    fields: [
      {
        key: 'documents_info',
        type: 'info',
        step: 'documents',
        role: 'custom',
        required: false,
        label: bi(
          'الوثائق اختيارية. الصيغ المقبولة: PDF وJPG وPNG، بحد أقصى 10 ميغابايت للملف و5 ملفات.',
          'Les documents sont facultatifs. Formats acceptés : PDF, JPG, PNG — 10 Mo max par fichier, 5 fichiers.',
        ),
      },
      ...slots.map(
        (s): FormField => ({
          key: s.key,
          type: 'file_upload',
          step: 'documents',
          role: 'custom',
          required: false,
          documentType: s.type,
          maxFiles: 1,
          label: bi(s.ar, s.fr),
        }),
      ),
      {
        key: 'other_documents',
        type: 'file_upload',
        step: 'documents',
        role: 'custom',
        required: false,
        documentType: 'OTHER',
        maxFiles: 3,
        label: bi('وثائق أخرى', 'Autres documents'),
      },
    ],
  };
}

function build(
  categoryCode: string,
  title: Bi,
  intro: Bi,
  specificSteps: Array<{ id: string; title: Bi }>,
  specificFields: FormField[],
  docs: ReturnType<typeof docsStep>,
): FormDefinition {
  return {
    schemaVersion: 1,
    categoryCode,
    title,
    intro,
    confirmationMessage: bi(
      'تم استلام طلبك. سيتواصل معك فريق AUBE DZ عبر وسيلة التواصل التي اخترتها.',
      "Votre demande a bien été reçue. L'équipe AUBE DZ vous contactera par le moyen choisi.",
    ),
    steps: [CONTACT_STEP, ...specificSteps, docs.step],
    fields: [...coreFields(), ...specificFields, ...docs.fields],
  };
}

const serviceRequest = build(
  'SERVICE_REQUEST',
  bi('طلب خدمة', 'Demande de service'),
  bi('اطلب إحدى خدماتنا، وسنعود إليك بعرض مناسب.', 'Demandez un de nos services, nous revenons vers vous avec une proposition.'),
  [{ id: 'request', title: bi('طلبك', 'Votre demande') }],
  [
    { key: 'services', type: 'service_multi', step: 'request', role: 'reporting', required: true, display: 'chips', label: bi('الخدمات المطلوبة', 'Services demandés') },
    {
      key: 'request_description',
      type: 'long_text',
      step: 'request',
      role: 'custom',
      required: true,
      rules: { minLength: 20, maxLength: 2000 },
      label: bi('وصف الطلب', 'Description de la demande'),
    },
    {
      key: 'company_status',
      type: 'single_choice',
      step: 'request',
      role: 'reporting',
      required: true,
      display: 'radio',
      label: bi('وضعية المؤسسة', "Situation de l'entreprise"),
      options: [opt('NOT_CREATED', 'لم تُنشأ بعد', 'Pas encore créée'), opt('IN_CREATION', 'قيد الإنشاء', 'En cours de création'), opt('EXISTING', 'مؤسسة قائمة', 'Entreprise existante')],
    },
    { key: 'activity_sector_id', type: 'sector', step: 'request', role: 'custom', required: false, label: bi('قطاع النشاط', "Secteur d'activité") },
    {
      key: 'desired_timeline',
      type: 'single_choice',
      step: 'request',
      role: 'reporting',
      required: true,
      display: 'radio',
      label: bi('الأجل المرغوب', 'Délai souhaité'),
      options: [opt('ASAP', 'في أقرب وقت', 'Dès que possible'), opt('ONE_MONTH', 'خلال شهر', "D'ici un mois"), opt('THREE_MONTHS', 'خلال 3 أشهر', "D'ici 3 mois"), opt('NOT_SURE', 'غير محدد', 'Je ne sais pas')],
    },
    { key: 'in_person_visit', type: 'yes_no', step: 'request', role: 'custom', required: false, label: bi('زيارة المكتب ممكنة؟', 'Visite au bureau possible ?') },
  ],
  docsStep([{ key: 'company_documents', type: 'COMPANY_DOCUMENT', ar: 'وثائق المؤسسة', fr: "Documents de l'entreprise" }]),
);

const projectHolder = build(
  'PROJECT_HOLDER',
  bi('حامل مشروع', 'Porteur de projet'),
  bi('قدّم مشروعك لنرافقك من الفكرة إلى الإنجاز.', "Présentez votre projet : nous vous accompagnons de l'idée à la réalisation."),
  [
    { id: 'project', title: bi('المشروع', 'Le projet') },
    { id: 'team', title: bi('الفريق والاحتياجات', 'Équipe et besoins') },
  ],
  [
    { key: 'project_name', type: 'short_text', step: 'project', role: 'reporting', required: true, rules: { minLength: 2, maxLength: 120 }, label: bi('اسم المشروع', 'Nom du projet') },
    { key: 'project_sector_id', type: 'sector', step: 'project', role: 'reporting', required: true, label: bi('القطاع', 'Secteur') },
    { key: 'project_location_country', type: 'country', step: 'project', role: 'custom', required: true, defaultValue: 'DZ', label: bi('بلد المشروع', 'Pays du projet') },
    {
      key: 'project_wilaya_id',
      type: 'wilaya',
      step: 'project',
      role: 'custom',
      required: true,
      condition: { field: 'project_location_country', op: 'equals', value: 'DZ' },
      label: bi('ولاية المشروع', 'Wilaya du projet'),
    },
    {
      key: 'project_stage',
      type: 'single_choice',
      step: 'project',
      role: 'reporting',
      required: true,
      display: 'radio',
      label: bi('مرحلة المشروع', 'Stade du projet'),
      options: [opt('IDEA', 'فكرة', 'Idée'), opt('PROTOTYPE', 'نموذج أولي', 'Prototype'), opt('LAUNCH', 'إطلاق', 'Lancement'), opt('OPERATING', 'في النشاط', 'En activité'), opt('EXPANSION', 'توسّع', 'Expansion')],
    },
    {
      key: 'project_description',
      type: 'long_text',
      step: 'project',
      role: 'custom',
      required: true,
      rules: { minLength: 50, maxLength: 3000 },
      label: bi('وصف المشروع والمشكل الذي يحله', 'Description du projet et problème résolu'),
    },
    { key: 'target_market', type: 'long_text', step: 'project', role: 'custom', required: true, rules: { minLength: 10, maxLength: 1500 }, label: bi('الزبائن المستهدفون', 'Clients cibles') },
    { key: 'product_or_service', type: 'long_text', step: 'project', role: 'custom', required: true, rules: { minLength: 10, maxLength: 1500 }, label: bi('المنتج أو الخدمة', 'Produit ou service') },
    {
      key: 'revenue_model',
      type: 'long_text',
      step: 'project',
      role: 'custom',
      required: false,
      rules: { maxLength: 1000 },
      condition: { field: 'project_stage', op: 'in', value: ['LAUNCH', 'OPERATING', 'EXPANSION'] },
      label: bi('نموذج المداخيل', 'Modèle de revenus'),
    },
    { key: 'team_size', type: 'number', step: 'team', role: 'custom', required: true, rules: { min: 1, max: 500 }, label: bi('عدد أعضاء الفريق', "Taille de l'équipe") },
    { key: 'team_description', type: 'long_text', step: 'team', role: 'custom', required: false, rules: { maxLength: 1500 }, label: bi('الفريق والخبرة', 'Équipe et expérience') },
    { key: 'estimated_budget_range', type: 'single_choice', step: 'team', role: 'reporting', required: true, display: 'dropdown', label: bi('الميزانية التقديرية', 'Budget estimé'), options: BUDGET },
    {
      key: 'self_funding_range',
      type: 'single_choice',
      step: 'team',
      role: 'reporting',
      required: true,
      display: 'dropdown',
      label: bi('المساهمة الذاتية المتوفرة', 'Apport personnel disponible'),
      options: [opt('NONE', 'لا شيء', 'Aucun'), ...BUDGET],
    },
    {
      key: 'support_needed',
      type: 'multi_choice',
      step: 'team',
      role: 'reporting',
      required: true,
      display: 'chips',
      label: bi('نوع المرافقة المطلوبة', 'Accompagnement souhaité'),
      options: [
        opt('CREATION', 'إنشاء المؤسسة', "Création d'entreprise"),
        opt('STRATEGY', 'الاستراتيجية', 'Stratégie'),
        opt('INCUBATION', 'الاحتضان', 'Incubation'),
        opt('TRAINING', 'التكوين', 'Formation'),
        opt('NETWORK', 'شبكة العلاقات', 'Réseau'),
        opt('FINANCING_ORIENTATION', 'التوجيه نحو التمويل', 'Orientation financement', 'FEATURE_INVESTOR_FORM'),
      ],
    },
    { key: 'has_business_plan', type: 'yes_no', step: 'team', role: 'custom', required: true, label: bi('هل لديك مخطط أعمال؟', 'Avez-vous un business plan ?') },
  ],
  (() => {
    const d = docsStep([]);
    d.fields.splice(1, 0, {
      key: 'business_plan',
      type: 'file_upload',
      step: 'documents',
      role: 'custom',
      required: false,
      documentType: 'BUSINESS_PLAN',
      maxFiles: 1,
      condition: { field: 'has_business_plan', op: 'equals', value: true },
      label: bi('مخطط الأعمال', 'Business plan'),
    });
    return d;
  })(),
);
// Fix condition order: business_plan references has_business_plan which is earlier (team step). OK.

const expert = build(
  'EXPERT',
  bi('خبير', 'Expert'),
  bi('انضم إلى شبكة خبراء AUBE DZ.', 'Rejoignez le réseau d’experts AUBE DZ.'),
  [{ id: 'profile', title: bi('الملف المهني', 'Profil professionnel') }],
  [
    {
      key: 'specializations',
      type: 'multi_choice',
      step: 'profile',
      role: 'reporting',
      required: true,
      display: 'chips',
      label: bi('التخصصات', 'Spécialisations'),
      options: [
        opt('FINANCE', 'المالية', 'Finance'),
        opt('LEGAL', 'القانون', 'Juridique'),
        opt('MARKETING', 'التسويق', 'Marketing'),
        opt('STRATEGY', 'الاستراتيجية', 'Stratégie'),
        opt('TECHNICAL', 'تقني', 'Technique'),
        opt('HR', 'الموارد البشرية', 'RH'),
        opt('ACCOUNTING', 'المحاسبة', 'Comptabilité'),
        opt('DIGITAL', 'الرقمنة', 'Digital'),
        opt('INDUSTRY', 'الصناعة', 'Industrie'),
        opt('AGRICULTURE', 'الفلاحة', 'Agriculture'),
        opt('OTHER', 'أخرى', 'Autre'),
      ],
    },
    { key: 'sectors', type: 'sector_multi', step: 'profile', role: 'reporting', required: true, display: 'chips', label: bi('القطاعات', 'Secteurs') },
    { key: 'years_experience', type: 'number', step: 'profile', role: 'reporting', required: true, rules: { min: 0, max: 60 }, label: bi('سنوات الخبرة', "Années d'expérience") },
    { key: 'qualifications', type: 'long_text', step: 'profile', role: 'custom', required: true, rules: { minLength: 2, maxLength: 1500 }, label: bi('الشهادات', 'Diplômes et certifications') },
    { key: 'experience_summary', type: 'long_text', step: 'profile', role: 'custom', required: true, rules: { minLength: 50, maxLength: 3000 }, label: bi('ملخص الخبرة', "Résumé de l'expérience") },
    { key: 'languages', type: 'multi_choice', step: 'profile', role: 'reporting', required: true, display: 'chips', label: bi('اللغات', 'Langues'), options: LANG_OPTIONS },
    {
      key: 'engagement_type',
      type: 'multi_choice',
      step: 'profile',
      role: 'reporting',
      required: true,
      display: 'chips',
      label: bi('نوع التعاون', 'Type de collaboration'),
      options: [opt('PROJECT_EVALUATION', 'تقييم المشاريع', 'Évaluation de projets'), opt('CONSULTING', 'استشارة', 'Conseil'), opt('MENTORING', 'إرشاد', 'Mentorat'), opt('TRAINING', 'تكوين', 'Formation')],
    },
    { key: 'availability', type: 'single_choice', step: 'profile', role: 'custom', required: true, display: 'radio', label: bi('التوفر', 'Disponibilité'), options: AVAILABILITY },
    { key: 'remote_possible', type: 'yes_no', step: 'profile', role: 'custom', required: true, label: bi('العمل عن بعد ممكن', 'Travail à distance possible') },
    { key: 'linkedin_url', type: 'short_text', step: 'profile', role: 'custom', required: false, rules: { maxLength: 200, https: true }, label: bi('رابط لينكدإن', 'Lien LinkedIn') },
  ],
  docsStep([{ key: 'cv', type: 'CV', ar: 'السيرة الذاتية', fr: 'CV' }]),
);

const trainer = build(
  'TRAINER',
  bi('مكوّن', 'Formateur'),
  bi('شارك خبرتك في التكوين مع رواد الأعمال.', 'Partagez votre expertise de formation avec les entrepreneurs.'),
  [{ id: 'training', title: bi('التكوين', 'Formation') }],
  [
    { key: 'training_topics', type: 'long_text', step: 'training', role: 'reporting', required: true, rules: { minLength: 10, maxLength: 1500 }, label: bi('مواضيع التكوين', 'Thèmes de formation') },
    {
      key: 'training_experience_years',
      type: 'number',
      step: 'training',
      role: 'custom',
      required: true,
      rules: { min: 0, max: 60 },
      label: bi('سنوات الخبرة في التكوين', "Années d'expérience en formation"),
    },
    { key: 'qualifications', type: 'long_text', step: 'training', role: 'custom', required: true, rules: { minLength: 2, maxLength: 1500 }, label: bi('الشهادات', 'Diplômes et certifications') },
    {
      key: 'formats',
      type: 'multi_choice',
      step: 'training',
      role: 'reporting',
      required: true,
      display: 'chips',
      label: bi('صيغة التكوين', 'Format'),
      options: [opt('IN_PERSON', 'حضوري', 'Présentiel'), opt('ONLINE', 'عن بعد', 'En ligne'), opt('HYBRID', 'مختلط', 'Hybride')],
    },
    { key: 'languages', type: 'multi_choice', step: 'training', role: 'reporting', required: true, display: 'chips', label: bi('لغات التكوين', 'Langues de formation'), options: LANG_OPTIONS },
    {
      key: 'audience',
      type: 'multi_choice',
      step: 'training',
      role: 'custom',
      required: false,
      display: 'chips',
      label: bi('الجمهور المستهدف', 'Public visé'),
      options: [opt('STUDENTS', 'طلبة', 'Étudiants'), opt('ENTREPRENEURS', 'رواد أعمال', 'Entrepreneurs'), opt('EMPLOYEES', 'موظفون', 'Salariés'), opt('MANAGERS', 'مسيرون', 'Managers'), opt('OTHER', 'أخرى', 'Autre')],
    },
    { key: 'availability', type: 'single_choice', step: 'training', role: 'custom', required: true, display: 'radio', label: bi('التوفر', 'Disponibilité'), options: AVAILABILITY },
  ],
  docsStep([{ key: 'training_program', type: 'TRAINING_PROGRAM', ar: 'نموذج برنامج تكوين', fr: 'Exemple de programme' }]),
);

const investor = build(
  'INVESTOR',
  bi('مستثمر', 'Investisseur'),
  bi('عرّفنا بمجالات اهتمامك.', "Présentez-nous vos domaines d'intérêt."),
  [{ id: 'profile', title: bi('الملف', 'Profil') }],
  [
    {
      key: 'investor_profile',
      type: 'single_choice',
      step: 'profile',
      role: 'reporting',
      required: true,
      display: 'radio',
      label: bi('الصفة', 'Profil'),
      options: [opt('INDIVIDUAL', 'فرد', 'Particulier'), opt('COMPANY', 'مؤسسة', 'Entreprise'), opt('DIASPORA_INDIVIDUAL', 'فرد من الجالية', 'Particulier de la diaspora'), opt('OTHER', 'أخرى', 'Autre')],
    },
    { key: 'sectors', type: 'sector_multi', step: 'profile', role: 'reporting', required: true, display: 'chips', label: bi('القطاعات المفضلة', 'Secteurs préférés') },
    {
      key: 'capacity_range',
      type: 'single_choice',
      step: 'profile',
      role: 'reporting',
      required: true,
      display: 'dropdown',
      label: bi('القدرة', 'Capacité'),
      options: [
        opt('LT_5M', 'أقل من 5 ملايين دج', 'Moins de 5 M DZD'),
        opt('5M_20M', 'من 5 إلى 20 مليون دج', '5 à 20 M DZD'),
        opt('20M_100M', 'من 20 إلى 100 مليون دج', '20 à 100 M DZD'),
        opt('GT_100M', 'أكثر من 100 مليون دج', 'Plus de 100 M DZD'),
        opt('PREFER_NOT_SAY', 'أفضّل عدم الإفصاح', 'Je préfère ne pas répondre'),
      ],
    },
    {
      key: 'investment_experience',
      type: 'single_choice',
      step: 'profile',
      role: 'custom',
      required: true,
      display: 'radio',
      label: bi('الخبرة', 'Expérience'),
      options: [opt('NONE', 'لا خبرة', 'Aucune'), opt('SOME', 'بعض الخبرة', 'Quelques expériences'), opt('EXPERIENCED', 'خبرة واسعة', 'Expérimenté')],
    },
    {
      key: 'involvement',
      type: 'single_choice',
      step: 'profile',
      role: 'reporting',
      required: true,
      display: 'radio',
      label: bi('مستوى المشاركة', 'Implication souhaitée'),
      options: [opt('PASSIVE', 'غير نشط', 'Passive'), opt('ADVISORY', 'استشاري', 'Conseil'), opt('ACTIVE', 'نشط', 'Active')],
    },
    { key: 'objectives', type: 'long_text', step: 'profile', role: 'custom', required: true, rules: { minLength: 2, maxLength: 1500 }, label: bi('الأهداف', 'Objectifs') },
  ],
  docsStep([]),
);

export const SEED_FORM_DEFINITIONS: Record<string, FormDefinition> = {
  SERVICE_REQUEST: serviceRequest,
  PROJECT_HOLDER: projectHolder,
  EXPERT: expert,
  TRAINER: trainer,
  INVESTOR: investor,
};

/** Locked-common-block-only definition for a new admin-created category. */
export function newCategoryDefinition(code: string, nameAr: string, nameFr: string): FormDefinition {
  return {
    schemaVersion: 1,
    categoryCode: code,
    title: { ar: nameAr, fr: nameFr },
    intro: { ar: '', fr: '' },
    confirmationMessage: serviceRequest.confirmationMessage,
    steps: [CONTACT_STEP, { id: 'details', title: { ar: 'التفاصيل', fr: 'Détails' } }],
    fields: coreFields(),
  };
}
