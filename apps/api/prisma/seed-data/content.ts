/* Initial website content (docs/11 §11.8) as Puck documents per language.
 * After go-live this content is edited with the page builder. */
import type { SiteSettings } from '@aube/shared';

type Item = { type: string; props: Record<string, unknown> };
type Doc = { data: { content: Item[]; root: { props: { title: string } } }; seoTitle: string; seoDescription: string };

let n = 0;
const b = (type: string, props: Record<string, unknown>): Item => ({ type, props: { id: `${type}-seed-${++n}`, ...props } });
const link = (kind: string, value: string, label: string) => ({ kind, value, label });
const none = { kind: 'none', value: '', label: '' };
const doc = (title: string, desc: string, content: Item[]): Doc => ({ data: { content, root: { props: { title } } }, seoTitle: title, seoDescription: desc });

/* ------------------------------------------------------------------ shared sections */

const promise = {
  ar: b('CtaBand', { title: 'محاور واحد، وملف متابَع من الألف إلى الياء', text: 'وضوح في الخطوات، متابعة منتظمة بالعربية والفرنسية، وشركاء معتمدون.', primary: none, secondary: none, variant: 'strip' }),
  fr: b('CtaBand', { title: 'Un seul interlocuteur, un dossier suivi de A à Z', text: 'Des étapes claires, un suivi régulier en arabe et en français, des partenaires agréés.', primary: none, secondary: none, variant: 'strip' }),
};

const steps = {
  ar: [
    { title: 'إرسال الطلب', text: 'تعبئة الاستمارة واستلام رقم مرجعي فوري.' },
    { title: 'الدراسة', text: 'مراجعة أولية للملف من طرف الفريق المختص.' },
    { title: 'التبادل', text: 'مكالمة أو لقاء لتدقيق الاحتياجات والوثائق.' },
    { title: 'الاتفاق', text: 'تحديد نطاق المرافقة والآجال بشكل مكتوب.' },
    { title: 'الانطلاق', text: 'تنفيذ الإجراءات ومباشرة النشاط ميدانيا.' },
  ],
  fr: [
    { title: 'Envoi de la demande', text: 'Remplissez le formulaire et recevez une référence immédiate.' },
    { title: 'Étude', text: 'Première revue du dossier par l’équipe dédiée.' },
    { title: 'Échange', text: 'Appel ou rendez-vous pour préciser besoins et documents.' },
    { title: 'Accord', text: 'Périmètre d’accompagnement et délais fixés par écrit.' },
    { title: 'Lancement', text: 'Exécution des démarches et démarrage de l’activité.' },
  ],
};

const values = {
  ar: [
    { icon: 'eye', title: 'الوضوح', subtitle: 'Clarté', text: 'خطوات وشروط مفهومة منذ البداية.' },
    { icon: 'handshake', title: 'الالتزام', subtitle: 'Engagement', text: 'مرافقة مستمرة حتى إتمام الإجراء.' },
    { icon: 'map-pin', title: 'القرب', subtitle: 'Proximité', text: 'مكتب فعلي في الجزائر وتواصل مباشر.' },
    { icon: 'award', title: 'الجدية', subtitle: 'Exigence', text: 'ملفات متقنة وشركاء موثوقون.' },
    { icon: 'flag', title: 'المنفعة الوطنية', subtitle: 'Utilité nationale', text: 'من مستهلك إلى منتج في خدمة الاقتصاد الوطني.' },
  ],
  fr: [
    { icon: 'eye', title: 'Clarté', subtitle: 'الوضوح', text: 'Des étapes et des conditions compréhensibles dès le départ.' },
    { icon: 'handshake', title: 'Engagement', subtitle: 'الالتزام', text: 'Un accompagnement continu jusqu’au bout de la démarche.' },
    { icon: 'map-pin', title: 'Proximité', subtitle: 'القرب', text: 'Un vrai bureau à Alger et un contact direct.' },
    { icon: 'award', title: 'Exigence', subtitle: 'الجدية', text: 'Des dossiers soignés et des partenaires fiables.' },
    { icon: 'flag', title: 'Utilité nationale', subtitle: 'المنفعة الوطنية', text: 'Du consommateur au producteur, au service de l’économie nationale.' },
  ],
};

const legalNote = {
  ar: b('RichText', { source: '**ملاحظة مهنية:** تُقدَّم جميع الاستشارات القانونية والمحاسبية وإجراءات التوثيق عبر شبكة شركائنا من المحامين والموثقين المعتمدين. لا نقدّم أي وعد بنتيجة أو بعائد.', width: 'wide', variant: 'callout', background: 'white' }),
  fr: b('RichText', { source: '**Note professionnelle :** le conseil juridique et comptable et les actes notariés sont assurés par nos avocats et notaires partenaires agréés. Aucun résultat ni rendement n’est promis.', width: 'wide', variant: 'callout', background: 'white' }),
};

const faqItems = {
  ar: [
    { question: 'هل أحتاج إلى إنشاء حساب لتقديم طلب؟', answer: 'لا. لا يتطلب الموقع إنشاء أي حساب. بعد الإرسال تحصل على رقم مرجعي ويتواصل معك فريقنا عبر الوسيلة التي تختارها.' },
    { question: 'هل يمكنني التقديم إذا كنت مقيما في فرنسا؟', answer: 'نعم. تدعم جميع الاستمارات أرقام الهاتف الدولية، ويمكن إجراء اللقاءات عن بعد.' },
    { question: 'من يتولى الجوانب القانونية والتوثيقية؟', answer: 'محامون وموثقون شركاء معتمدون. AUBE DZ تنسّق ملفك وتتابعه.' },
    { question: 'هل الوثائق إلزامية؟', answer: 'لا. رفع الوثائق اختياري (PDF أو JPG أو PNG، حتى 10 ميغابايت للملف و5 ملفات).' },
    { question: 'كيف تُحمى معطياتي الشخصية؟', answer: 'تُحفظ معطياتك على خوادم في الجزائر ولا يطلع عليها إلا فريق AUBE DZ. راجع [سياسة الخصوصية](/ar/privacy/).' },
  ],
  fr: [
    { question: 'Dois-je créer un compte pour déposer une demande ?', answer: 'Non. Aucun compte n’est nécessaire. Après l’envoi, vous recevez une référence et notre équipe vous contacte par le moyen choisi.' },
    { question: 'Puis-je postuler si je vis en France ?', answer: 'Oui. Tous les formulaires acceptent les numéros internationaux et les rendez-vous peuvent se faire à distance.' },
    { question: 'Qui s’occupe des aspects juridiques et notariés ?', answer: 'Des avocats et notaires partenaires agréés. AUBE DZ coordonne et suit votre dossier.' },
    { question: 'Les documents sont-ils obligatoires ?', answer: 'Non. L’envoi de documents est facultatif (PDF, JPG ou PNG, 10 Mo max par fichier, 5 fichiers).' },
    { question: 'Comment mes données sont-elles protégées ?', answer: 'Vos données sont hébergées en Algérie et consultées uniquement par l’équipe AUBE DZ. Voir la [politique de confidentialité](/fr/privacy/).' },
  ],
};

const finalCta = {
  ar: b('CtaBand', { title: 'هل لديك فكرة مشروع أو تحتاج إلى توطين في الجزائر؟', text: 'ابدأ بإرسال طلبك الآن، وسيتواصل معك مستشار من فريق حسين داي لمرافقتك خطوة بخطوة.', primary: link('page', 'join', 'انضم إلينا الآن'), secondary: link('page', 'contact', 'تواصل معنا'), variant: 'indigo' }),
  fr: b('CtaBand', { title: 'Un projet en tête ou besoin d’une domiciliation en Algérie ?', text: 'Envoyez votre demande : un conseiller de notre bureau de Hussein Dey vous accompagne pas à pas.', primary: link('page', 'join', 'Rejoignez-nous'), secondary: link('page', 'contact', 'Nous contacter'), variant: 'indigo' }),
};

/* ------------------------------------------------------------------ Stitch-detailed sections */

const servicePoints = {
  ar: [
    { code: 'DOMICILIATION', points: 'عقد توطين قانوني مطابق للتنظيم المعمول به\nاستقبال البريد الإداري وإشعارك فور وصوله' },
    { code: 'COMPANY_CREATION', points: 'توجيه حول الشكل القانوني (SARL، EURL، SPA…)\nتجهيز الملف الإداري ومتابعة الإيداع' },
    { code: 'ADMIN_ADVICE', points: 'مراجعة الوثائق والتحقق من اكتمال الملف\nمتابعة الإجراءات الدورية للمؤسسة' },
    { code: 'OPPORTUNITY_ORIENTATION', points: 'قراءة أولية للقطاع المستهدف\nتوجيه نحو الخبراء والهياكل الميدانية' },
    { code: 'STRATEGIC_STUDY', points: 'تحليل السوق المحلي والمنافسة\nهيكلة نموذج العمل وخطة التنفيذ' },
    { code: 'LEGAL_PARTNERS', points: 'صياغة العقود الأساسية والتوثيق الرسمي\nاستشارة قانونية ومحاسبية متخصصة عبر الشركاء' },
  ],
  fr: [
    { code: 'DOMICILIATION', points: 'Contrat de domiciliation conforme à la réglementation\nRéception du courrier administratif et notification immédiate' },
    { code: 'COMPANY_CREATION', points: 'Conseil sur la forme juridique (SARL, EURL, SPA…)\nPréparation du dossier et suivi du dépôt' },
    { code: 'ADMIN_ADVICE', points: 'Revue des documents et vérification du dossier\nSuivi des obligations périodiques de l’entreprise' },
    { code: 'OPPORTUNITY_ORIENTATION', points: 'Première lecture du secteur ciblé\nMise en relation avec experts et structures de terrain' },
    { code: 'STRATEGIC_STUDY', points: 'Analyse du marché local et de la concurrence\nModèle économique et plan d’exécution' },
    { code: 'LEGAL_PARTNERS', points: 'Rédaction des statuts et actes notariés\nConseil juridique et comptable via nos partenaires' },
  ],
};

const timeline = {
  ar: [
    { title: 'إرسال الطلب', text: '', duration: 'المدة: فورية عند الإيداع', client: 'تعبئة الاستمارة المناسبة وإرفاق الوثائق الاختيارية إن توفرت.', aube: 'توليد رقم مرجعي فوري وإشعار فريق الاستقبال في حسين داي.' },
    { title: 'الدراسة الأولية', text: '', duration: 'المدة: تُحدَّد مع الفريق', client: 'الاحتفاظ بالرقم المرجعي ومتابعة البريد أو الواتساب.', aube: 'فحص المعطيات وتقييم الجوانب الإدارية والاحتياجات القطاعية.' },
    { title: 'التبادل والمناقشة', text: '', duration: 'المدة: تُحدَّد مع الفريق', client: 'توضيح الأهداف والموقع (الجزائر أو الخارج) والجدول الزمني.', aube: 'تنظيم مكالمة أو لقاء وتحديد قائمة الوثائق والشركاء المعنيين.' },
    { title: 'الاتفاق', text: '', duration: 'المدة: تُحدَّد مع الفريق', client: 'المصادقة على نطاق المرافقة وتقديم الوثائق الرسمية.', aube: 'تأكيد خطة العمل والتنسيق عند اللزوم مع المحامي أو الموثق الشريك.' },
    { title: 'الانطلاق', text: '', duration: 'المرحلة التنفيذية', client: 'مباشرة النشاط ومتابعة المستجدات مع المحاور المخصص.', aube: 'تنفيذ الإجراءات وتسليم الوثائق ومرافقة البداية الميدانية.' },
  ],
  fr: [
    { title: 'Envoi de la demande', text: '', duration: 'Délai : immédiat au dépôt', client: 'Remplir le formulaire adapté et joindre les documents facultatifs disponibles.', aube: 'Génération d’une référence immédiate et notification de l’équipe d’accueil.' },
    { title: 'Étude préliminaire', text: '', duration: 'Délai : fixé avec l’équipe', client: 'Conserver la référence et suivre vos e-mails ou WhatsApp.', aube: 'Examen des informations, des aspects administratifs et des besoins sectoriels.' },
    { title: 'Échange et discussion', text: '', duration: 'Délai : fixé avec l’équipe', client: 'Préciser objectifs, localisation (Algérie ou étranger) et calendrier.', aube: 'Appel ou rendez-vous, liste des documents et partenaires concernés.' },
    { title: 'Accord', text: '', duration: 'Délai : fixé avec l’équipe', client: 'Valider le périmètre d’accompagnement et fournir les pièces officielles.', aube: 'Confirmation du plan d’action et coordination avec l’avocat ou le notaire partenaire.' },
    { title: 'Lancement', text: '', duration: 'Phase d’exécution', client: 'Démarrer l’activité et suivre l’avancement avec votre interlocuteur.', aube: 'Exécution des démarches, remise des documents et accompagnement du démarrage.' },
  ],
};

const joinDetails = {
  ar: [
    { code: 'SERVICE_REQUEST', duration: '5 دقائق', who: 'للمقاولين والشركات الراغبين في التوطين التجاري، إنشاء مؤسسة، أو استشارة إدارية.', needs: 'بيانات الاتصال، الخدمات المطلوبة، ووصف مختصر للجدول الزمني (الوثائق اختيارية).' },
    { code: 'PROJECT_HOLDER', duration: '10 دقائق', who: 'لمن لديه فكرة أو مشروع قيد التطوير في الجزائر أو من الجالية ويبحث عن مرافقة وهيكلة.', needs: 'نبذة عن المشروع والسوق، الفريق، نطاق الميزانية، وخطة عمل اختيارية (PDF).' },
    { code: 'EXPERT', duration: '8 دقائق', who: 'للخبراء والمستشارين الراغبين في تقييم ومرافقة المشاريع حسب تخصصاتهم القطاعية.', needs: 'التخصصات والقطاعات، سنوات الخبرة، اللغات، التفرغ، والسيرة الذاتية (اختياري).' },
    { code: 'TRAINER', duration: '8 دقائق', who: 'للمكوّنين الراغبين في تأطير الورشات والدورات العملية لرواد الأعمال.', needs: 'محاور التكوين، الفئة المستهدفة، صيغ التكوين، والبرنامج التكويني (اختياري).' },
  ],
  fr: [
    { code: 'SERVICE_REQUEST', duration: '5 min', who: 'Entrepreneurs et entreprises souhaitant une domiciliation, une création d’entreprise ou un conseil administratif.', needs: 'Coordonnées, services souhaités et bref calendrier (documents facultatifs).' },
    { code: 'PROJECT_HOLDER', duration: '10 min', who: 'Toute personne ayant une idée ou un projet en Algérie ou depuis la diaspora et cherchant un accompagnement.', needs: 'Présentation du projet et du marché, équipe, budget estimé, business plan facultatif (PDF).' },
    { code: 'EXPERT', duration: '8 min', who: 'Experts et consultants souhaitant évaluer et accompagner des projets dans leurs domaines.', needs: 'Spécialisations et secteurs, années d’expérience, langues, disponibilité, CV (facultatif).' },
    { code: 'TRAINER', duration: '8 min', who: 'Formateurs souhaitant animer des ateliers et formations pratiques pour les entrepreneurs.', needs: 'Thèmes de formation, public visé, formats, programme (facultatif).' },
  ],
};

/* ------------------------------------------------------------------ pages */

export const SEED_PAGES: Array<{ slug: string; AR: Doc; FR: Doc }> = [
  {
    slug: 'home',
    AR: doc('AUBE DZ — مؤسستك في الجزائر، بلا تأخير وبلا تعقيد', 'AUBE DZ ترافق رواد الأعمال في الجزائر والجالية من الفكرة إلى مؤسسة قائمة: توطين، إنشاء مؤسسة، استشارة ودراسة.', [
      b('Hero', { eyebrow: 'من مستهلك إلى منتج', title: 'مؤسستك في الجزائر، بلا تأخير وبلا تعقيد', subtitle: 'من الفكرة إلى مشروع ناجح: نرافقك خطوة بخطوة في التوطين، إنشاء المؤسسة، والدراسات الاستراتيجية في الجزائر ومن الخارج.', primary: link('page', 'join', 'انضم إلينا'), secondary: link('page', 'services', 'اكتشف خدماتنا'), imageId: '', showPhoneMockup: true, background: 'night' }),
      promise.ar,
      b('ServicesGrid', { eyebrow: 'خدماتنا', title: 'ست خدمات عملية لإطلاق مؤسستك وتطويرها', subtitle: 'نجمع لك الإجراءات الإدارية والتوجيه الاستراتيجي في مسار واحد واضح، دون وسطاء عشوائيين.', services: [], showRequestButton: true, background: 'mist' }),
      b('JoinCards', { eyebrow: 'انضم إلينا', title: 'من يمكنه التقديم عبر المنصة؟', subtitle: 'اختر الفئة المناسبة لوضعك وأرسل ملفك دون الحاجة لإنشاء حساب.', background: 'white' }),
      b('ProcessSteps', { eyebrow: 'كيف نعمل', title: 'خمس خطوات واضحة من الطلب إلى الانطلاق', subtitle: '', steps: steps.ar, highlightLast: true, background: 'mist' }),
      b('FeatureCards', { eyebrow: 'قيمنا', title: 'خمس ركائز توجه عملنا اليومي', subtitle: '', columns: '5', items: values.ar, background: 'white' }),
      legalNote.ar,
      b('ImageText', { eyebrow: 'الجزائر والجالية', title: 'من الجزائر أو من الخارج', text: 'سواء كنت مقيما في الجزائر أو ضمن الجالية الجزائرية في فرنسا والخارج، يمكنك إطلاق مشروعك ومتابعة ملفك عن بعد بوضوح، مع خط اتصال مباشر في الجزائر وفرنسا.', imageId: '', side: 'start', showContacts: true, background: 'mist' }),
      b('FaqAccordion', { eyebrow: 'أسئلة شائعة', title: 'إجابات واضحة قبل تقديم طلبك', items: faqItems.ar.slice(0, 3), background: 'white' }),
      finalCta.ar,
    ]),
    FR: doc('AUBE DZ — Votre entreprise en Algérie. Sans délai. Sans complication.', 'AUBE DZ accompagne les entrepreneurs en Algérie et dans la diaspora, de l’idée à l’entreprise : domiciliation, création, conseil et études.', [
      b('Hero', { eyebrow: 'Du consommateur au producteur', title: 'Votre entreprise en Algérie. Sans délai. Sans complication.', subtitle: 'De l’idée au projet réussi : nous vous accompagnons pas à pas — domiciliation, création d’entreprise et études stratégiques, en Algérie comme depuis l’étranger.', primary: link('page', 'join', 'Rejoignez-nous'), secondary: link('page', 'services', 'Découvrir nos services'), imageId: '', showPhoneMockup: true, background: 'night' }),
      promise.fr,
      b('ServicesGrid', { eyebrow: 'Nos services', title: 'Six services concrets pour lancer et développer votre entreprise', subtitle: 'Démarches administratives et orientation stratégique réunies dans un parcours unique et clair.', services: [], showRequestButton: true, background: 'mist' }),
      b('JoinCards', { eyebrow: 'Rejoignez-nous', title: 'Qui peut déposer une demande ?', subtitle: 'Choisissez la catégorie qui vous correspond et envoyez votre dossier, sans créer de compte.', background: 'white' }),
      b('ProcessSteps', { eyebrow: 'Comment ça marche', title: 'Cinq étapes claires, de la demande au lancement', subtitle: '', steps: steps.fr, highlightLast: true, background: 'mist' }),
      b('FeatureCards', { eyebrow: 'Nos valeurs', title: 'Cinq piliers qui guident notre travail', subtitle: '', columns: '5', items: values.fr, background: 'white' }),
      legalNote.fr,
      b('ImageText', { eyebrow: 'Algérie & diaspora', title: 'Depuis l’Algérie ou l’étranger', text: 'Que vous viviez en Algérie ou dans la diaspora en France et ailleurs, lancez votre projet et suivez votre dossier à distance, avec une ligne directe en Algérie et en France.', imageId: '', side: 'start', showContacts: true, background: 'mist' }),
      b('FaqAccordion', { eyebrow: 'Questions fréquentes', title: 'Des réponses claires avant de postuler', items: faqItems.fr.slice(0, 3), background: 'white' }),
      finalCta.fr,
    ]),
  },
  {
    slug: 'about',
    AR: doc('من نحن — AUBE DZ', 'AUBE DZ INVEST PRO، شركة جزائرية مقرها حسين داي، ترافق إنشاء المؤسسات وتطويرها.', [
      b('PageHeader', { eyebrow: 'من نحن', title: 'من الفكرة إلى مشروع ناجح', subtitle: 'AUBE DZ INVEST PRO شركة ذات مسؤولية محدودة جزائرية، مقرها حسين داي بالجزائر العاصمة. مهمتنا: مساعدة الجزائريين على الانتقال من مستهلكين إلى منتجين.', primary: none }),
      b('RichText', { source: '## مهمتنا\nمن مستهلك إلى منتج: نرافق إنشاء المؤسسات وتطويرها، ونربط رواد الأعمال بشبكة من الخبراء والمكونين والشركاء المهنيين.\n\n## وعدنا\n**محاور واحد، وملف متابَع من الألف إلى الياء.**\n\n## شعاراتنا\n- من الفكرة إلى مشروع ناجح\n- راسخون في الجزائر، منفتحون على العالم', width: 'narrow', variant: 'plain', background: 'white' }),
      b('FeatureCards', { eyebrow: 'قيمنا', title: 'خمس ركائز', subtitle: '', columns: '5', items: values.ar, background: 'mist' }),
      legalNote.ar,
      finalCta.ar,
    ]),
    FR: doc('À propos — AUBE DZ', 'AUBE DZ INVEST PRO, société algérienne basée à Hussein Dey, accompagne la création et le développement d’entreprises.', [
      b('PageHeader', { eyebrow: 'À propos', title: 'De l’idée au projet réussi', subtitle: 'AUBE DZ INVEST PRO est une SARL algérienne basée à Hussein Dey (Alger). Notre mission : aider les Algériens à passer de consommateurs à producteurs.', primary: none }),
      b('RichText', { source: '## Notre mission\nDu consommateur au producteur : nous accompagnons la création et le développement d’entreprises et relions les entrepreneurs à un réseau d’experts, de formateurs et de partenaires professionnels.\n\n## Notre promesse\n**Un seul interlocuteur, un dossier suivi de A à Z.**\n\n## Nos signatures\n- De l’idée au projet réussi\n- Ancrés en Algérie, ouverts sur le monde', width: 'narrow', variant: 'plain', background: 'white' }),
      b('FeatureCards', { eyebrow: 'Nos valeurs', title: 'Cinq piliers', subtitle: '', columns: '5', items: values.fr, background: 'mist' }),
      legalNote.fr,
      finalCta.fr,
    ]),
  },
  {
    slug: 'services',
    AR: doc('خدماتنا — AUBE DZ', 'التوطين، إنشاء المؤسسة، الاستشارة الإدارية، التوجيه نحو الفرص، الدراسة الاستراتيجية، المحامون والموثقون الشركاء.', [
      b('PageHeader', { eyebrow: 'خدمات AUBE DZ', title: 'خدمات عملية مصممة لمؤسستك في الجزائر', subtitle: 'اختر الخدمة التي تناسب مرحلة مشروعك الحالية واطلبها مباشرة دون تعقيد.', primary: none }),
      b('ServicesGrid', { eyebrow: '', title: '', subtitle: '', layout: 'detailed2', services: servicePoints.ar, showRequestButton: true, background: 'mist' }),
      legalNote.ar,
      finalCta.ar,
    ]),
    FR: doc('Nos services — AUBE DZ', 'Domiciliation, création d’entreprise, conseil administratif, orientation, étude stratégique, avocats et notaires partenaires.', [
      b('PageHeader', { eyebrow: 'Services AUBE DZ', title: 'Des services concrets pensés pour votre entreprise en Algérie', subtitle: 'Choisissez le service adapté à l’étape actuelle de votre projet et demandez-le directement, sans complication.', primary: none }),
      b('ServicesGrid', { eyebrow: '', title: '', subtitle: '', layout: 'detailed2', services: servicePoints.fr, showRequestButton: true, background: 'mist' }),
      legalNote.fr,
      finalCta.fr,
    ]),
  },
  {
    slug: 'how-it-works',
    AR: doc('كيف نعمل — AUBE DZ', 'أرسل طلبك، ندرسه، نتواصل معك، نتفق، ثم نبدأ العمل.', [
      b('PageHeader', { eyebrow: 'مسار المرافقة', title: 'خمس خطوات واضحة من أول طلب إلى الانطلاق', subtitle: 'تعرف في كل مرحلة على ما تقدمه أنت وما يقوم به فريق AUBE DZ. الآجال التقديرية تُحدَّد بالتنسيق مع الفريق حسب طبيعة الملف.', primary: none }),
      b('ProcessSteps', { eyebrow: '', title: '', subtitle: '', layout: 'timeline', steps: timeline.ar, highlightLast: true, background: 'mist' }),
      b('RichText', { source: '## بعد الإرسال\n- تحصل فورا على رقم مرجعي بصيغة AUBE-2026-XXXXXX.\n- يدرس فريقنا ملفك ويتواصل معك عبر الهاتف أو واتساب أو البريد الإلكتروني.\n- اللقاءات والاتفاقات تتم مباشرة مع فريقنا، حضوريا أو عن بعد.\n\n**القبول الإداري لا يعني توقيع عقد ولا أي التزام بالتمويل.**', width: 'narrow', variant: 'plain', background: 'mist' }),
      finalCta.ar,
    ]),
    FR: doc('Comment ça marche — AUBE DZ', 'Envoyez votre demande, étude, échange, accord, lancement.', [
      b('PageHeader', { eyebrow: 'Parcours d’accompagnement', title: 'Cinq étapes claires, de la première demande au lancement', subtitle: 'À chaque étape, ce que vous fournissez et ce que fait l’équipe AUBE DZ. Les délais sont fixés avec l’équipe selon votre dossier.', primary: none }),
      b('ProcessSteps', { eyebrow: '', title: '', subtitle: '', layout: 'timeline', steps: timeline.fr, highlightLast: true, background: 'mist' }),
      b('RichText', { source: '## Après l’envoi\n- Vous recevez immédiatement une référence au format AUBE-2026-XXXXXX.\n- Notre équipe étudie votre dossier et vous contacte par téléphone, WhatsApp ou e-mail.\n- Les rendez-vous et accords se font directement avec notre équipe, en présentiel ou à distance.\n\n**L’acceptation administrative ne signifie ni contrat signé ni engagement de financement.**', width: 'narrow', variant: 'plain', background: 'mist' }),
      finalCta.fr,
    ]),
  },
  {
    slug: 'join',
    AR: doc('انضم إلينا — AUBE DZ', 'اختر الاستمارة المناسبة: طلب خدمة، حامل مشروع، خبير، مكوّن.', [
      b('PageHeader', { eyebrow: 'اختر استمارتك', title: 'انضم إلى منظومة AUBE DZ', subtitle: 'لا تحتاج إلى إنشاء حساب. اختر الفئة التي تناسب وضعك واملأ الاستمارة في دقائق.', primary: none }),
      b('JoinCards', { eyebrow: '', title: '', subtitle: '', layout: 'detailed2', details: joinDetails.ar, background: 'mist' }),
    ]),
    FR: doc('Rejoignez-nous — AUBE DZ', 'Choisissez le formulaire adapté : demande de service, porteur de projet, expert, formateur.', [
      b('PageHeader', { eyebrow: 'Choisissez votre formulaire', title: 'Rejoignez l’écosystème AUBE DZ', subtitle: 'Aucun compte à créer. Choisissez la catégorie qui vous correspond et remplissez le formulaire en quelques minutes.', primary: none }),
      b('JoinCards', { eyebrow: '', title: '', subtitle: '', layout: 'detailed2', details: joinDetails.fr, background: 'mist' }),
    ]),
  },
  {
    slug: 'faq',
    AR: doc('أسئلة شائعة — AUBE DZ', 'إجابات حول التقديم، الوثائق، الجالية وحماية المعطيات.', [
      b('PageHeader', { eyebrow: 'أسئلة شائعة', title: 'كل ما تحتاج معرفته قبل التقديم', subtitle: 'إجابات واضحة حول التقديم، الوثائق، الجالية وحماية معطياتك.', primary: none }),
      b('FaqAccordion', { eyebrow: '', title: '', items: faqItems.ar, background: 'mist' }),
      finalCta.ar,
    ]),
    FR: doc('FAQ — AUBE DZ', 'Réponses sur le dépôt, les documents, la diaspora et la protection des données.', [
      b('PageHeader', { eyebrow: 'Questions fréquentes', title: 'Tout savoir avant de postuler', subtitle: 'Des réponses claires sur le dépôt, les documents, la diaspora et la protection de vos données.', primary: none }),
      b('FaqAccordion', { eyebrow: '', title: '', items: faqItems.fr, background: 'mist' }),
      finalCta.fr,
    ]),
  },
  {
    slug: 'contact',
    AR: doc('تواصل معنا — AUBE DZ', 'مكتب AUBE DZ في حسين داي، الجزائر العاصمة. واتساب، هاتف وبريد إلكتروني.', [
      b('PageHeader', { eyebrow: 'تواصل معنا', title: 'خطوط اتصال مباشرة في الجزائر وفرنسا', subtitle: 'فريقنا في حسين داي بالجزائر العاصمة رهن إشارتكم للإجابة عن استفساراتكم.', primary: none }),
      b('ContactCards', {
        eyebrow: '',
        title: '',
        layout: 'office',
        whatsappNote: 'تواصل سريع بالعربية أو الفرنسية.',
        phoneFrNote: 'مخصص لحاملي المشاريع المقيمين بالخارج.',
        officeEyebrow: 'العنوان وساعات العمل',
        officeTitle: 'مكتب حسين داي، الجزائر',
        hoursTitle: 'أوقات الاستقبال (تأكيد الموعد مسبقا)',
        hours: 'الأحد - الخميس: 09:00 - 17:00\nالجمعة والسبت: مغلق',
        mapTitle: 'خريطة المكتب — حسين داي',
        mapLink: link('url', 'https://www.openstreetmap.org/search?query=Hussein%20Dey%20Alger', 'فتح الخريطة'),
        background: 'mist',
      }),
    ]),
    FR: doc('Contact — AUBE DZ', 'Bureau AUBE DZ à Hussein Dey, Alger. WhatsApp, téléphone et e-mail.', [
      b('PageHeader', { eyebrow: 'Contact', title: 'Des lignes directes en Algérie et en France', subtitle: 'Notre équipe de Hussein Dey (Alger) répond à toutes vos questions.', primary: none }),
      b('ContactCards', {
        eyebrow: '',
        title: '',
        layout: 'office',
        whatsappNote: 'Échange rapide en arabe ou en français.',
        phoneFrNote: 'Dédié aux porteurs de projet résidant à l’étranger.',
        officeEyebrow: 'Adresse et horaires',
        officeTitle: 'Bureau de Hussein Dey, Alger',
        hoursTitle: 'Accueil (sur rendez-vous confirmé)',
        hours: 'Dimanche - jeudi : 09:00 - 17:00\nVendredi et samedi : fermé',
        mapTitle: 'Plan d’accès — Hussein Dey',
        mapLink: link('url', 'https://www.openstreetmap.org/search?query=Hussein%20Dey%20Alger', 'Ouvrir la carte'),
        background: 'mist',
      }),
    ]),
  },
  {
    slug: 'privacy',
    AR: doc('سياسة الخصوصية — AUBE DZ', 'كيف تجمع AUBE DZ معطياتك الشخصية وتستعملها وتحميها.', [
      b('PageHeader', { eyebrow: 'حماية المعطيات', title: 'سياسة الخصوصية', subtitle: 'كيف تجمع AUBE DZ معطياتك الشخصية وتستعملها وتحميها.', primary: none }),
    ]),
    FR: doc('Politique de confidentialité — AUBE DZ', 'Comment AUBE DZ collecte, utilise et protège vos données personnelles.', [
      b('PageHeader', { eyebrow: 'Protection des données', title: 'Politique de confidentialité', subtitle: 'Comment AUBE DZ collecte, utilise et protège vos données personnelles.', primary: none }),
    ]),
  },
  {
    slug: 'legal',
    AR: doc('الإشعارات القانونية — AUBE DZ', 'المعلومات القانونية لشركة AUBE DZ INVEST PRO.', [
      b('PageHeader', { eyebrow: 'معلومات قانونية', title: 'الإشعارات القانونية', subtitle: 'المعلومات القانونية الخاصة بشركة AUBE DZ INVEST PRO وبهذا الموقع.', primary: none }),
      b('RichText', { source: '**AUBE DZ INVEST PRO** — شركة ذات مسؤولية محدودة (SARL)، الجزائر.\n\nالعنوان: Rue Mohamed Hamlet N°08, Étage 02, Hussein Dey, Alger\n\nالبريد الإلكتروني: [contact@aube-dz.com](mailto:contact@aube-dz.com)\n\nالاستضافة: خادم مخصص في الجزائر.', width: 'narrow', variant: 'plain', background: 'white' }),
    ]),
    FR: doc('Mentions légales — AUBE DZ', 'Informations légales de la société AUBE DZ INVEST PRO.', [
      b('PageHeader', { eyebrow: 'Informations légales', title: 'Mentions légales', subtitle: 'Informations légales relatives à la société AUBE DZ INVEST PRO et à ce site.', primary: none }),
      b('RichText', { source: '**AUBE DZ INVEST PRO** — SARL de droit algérien.\n\nAdresse : Rue Mohamed Hamlet N°08, Étage 02, Hussein Dey, Alger\n\nE-mail : [contact@aube-dz.com](mailto:contact@aube-dz.com)\n\nHébergement : serveur dédié situé en Algérie.', width: 'narrow', variant: 'plain', background: 'white' }),
    ]),
  },
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  contacts: {
    addressAr: 'شارع محمد حملت رقم 08، الطابق 02، حسين داي، الجزائر',
    addressFr: 'Rue Mohamed Hamlet N°08, Étage 02, Hussein Dey, Alger',
    phoneDz: '+213 654 88 00 40',
    phoneFr: '+33 6 62 36 69 14',
    whatsapp: '+213654880040',
    email: 'contact@aube-dz.com',
    emailBackup: 'aubedzinvestpro002@gmail.com',
    instagram: '@aubedz.officiel',
    tiktok: '@aubedz.officiel',
    linktree: 'linktr.ee/aubedz.officiel',
  },
  menu: [
    { slug: 'home', label: { ar: 'الرئيسية', fr: 'Accueil' } },
    { slug: 'services', label: { ar: 'خدماتنا', fr: 'Services' } },
    { slug: 'how-it-works', label: { ar: 'كيف نعمل', fr: 'Comment ça marche' } },
    { slug: 'about', label: { ar: 'من نحن', fr: 'À propos' } },
    { slug: 'contact', label: { ar: 'تواصل معنا', fr: 'Contact' } },
  ],
  footerLinks: [
    { slug: 'faq', label: { ar: 'أسئلة شائعة', fr: 'FAQ' } },
    { slug: 'privacy', label: { ar: 'سياسة الخصوصية', fr: 'Confidentialité' } },
    { slug: 'legal', label: { ar: 'الإشعارات القانونية', fr: 'Mentions légales' } },
  ],
  seoImageMediaId: null,
  maintenanceMode: false,
  maintenanceMessage: { ar: 'الموقع قيد الصيانة. نعود قريبا.', fr: 'Site en maintenance. Nous revenons très vite.' },
};

export const PRIVACY_NOTICE_V1 = {
  ar: `## سياسة الخصوصية (نسخة أولية — في انتظار مراجعة المحامي)
**المسؤول عن المعالجة:** AUBE DZ INVEST PRO، حسين داي، الجزائر.

**المعطيات المجمعة:** الاسم، وسائل الاتصال، بلد الإقامة والولاية والمدينة، والمعلومات التي تقدمها في الاستمارة، والوثائق الاختيارية. لا نجمع رقم التعريف الوطني ولا المعطيات البنكية ولا تاريخ الميلاد.

**الغرض:** دراسة طلبك والتواصل معك.

**الاطلاع:** فريق AUBE DZ فقط. تُستضاف المعطيات على خوادم في الجزائر.

**مدة الحفظ:** حسب الجدول المعتمد (مثلا 24 شهرا بعد غلق الطلب المرفوض أو المسحوب).

**حقوقك:** الاطلاع، التصحيح، السحب وإخفاء الهوية، عبر contact@aube-dz.com مع ذكر رقمك المرجعي (القانون 18-07 المعدل بالقانون 25-11).`,
  fr: `## Politique de confidentialité (version initiale — en attente de revue par l’avocat)
**Responsable du traitement :** AUBE DZ INVEST PRO, Hussein Dey, Alger.

**Données collectées :** nom, coordonnées, pays de résidence, wilaya et ville, informations du formulaire et documents facultatifs. Aucun numéro d’identité, donnée bancaire ni date de naissance.

**Finalité :** étudier votre demande et vous contacter.

**Accès :** uniquement l’équipe AUBE DZ. Les données sont hébergées sur des serveurs en Algérie.

**Durée de conservation :** selon le calendrier approuvé (par ex. 24 mois après la clôture d’une demande refusée ou retirée).

**Vos droits :** accès, rectification, retrait et anonymisation, via contact@aube-dz.com en indiquant votre référence (loi 18-07 modifiée par la loi 25-11).`,
};
