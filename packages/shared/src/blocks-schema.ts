/**
 * Page-builder allow-list (docs/12 §12.3). Single source for:
 *  - the Puck editor fields (packages/blocks builds its config from this),
 *  - the server sanitizer (apps/api cms module validates page data against this).
 * Any block type or prop not listed here is rejected or stripped (CONTENT_NOT_ALLOWED).
 */
import { CATEGORY_ICONS } from './enums';

export type BlockField =
  | { kind: 'text'; label: string; max: number }
  | { kind: 'textarea'; label: string; max: number }
  | { kind: 'richtext'; label: string; max: number }
  | { kind: 'select'; label: string; options: readonly string[] }
  | { kind: 'boolean'; label: string }
  | { kind: 'icon'; label: string }
  | { kind: 'media'; label: string }
  | { kind: 'link'; label: string }
  | { kind: 'service'; label: string }
  | { kind: 'category'; label: string }
  | { kind: 'array'; label: string; max: number; item: Record<string, BlockField> }
  | { kind: 'slot'; label: string };

export interface BlockSchema {
  label: { ar: string; fr: string };
  fields: Record<string, BlockField>;
  defaults: Record<string, unknown>;
}

export const BLOCK_ICONS = [
  ...CATEGORY_ICONS,
  'shield',
  'target',
  'eye',
  'compass',
  'award',
  'flag',
  'map-pin',
  'phone',
  'mail',
  'chat',
  'globe',
  'rocket',
  'file',
  'check',
] as const;

export const LINK_KINDS = ['none', 'page', 'form', 'whatsapp', 'url'] as const;

const bg2 = { kind: 'select', label: 'Background', options: ['white', 'mist'] } as const;
const emptyLink = { kind: 'none', value: '', label: '' };

export const BLOCK_SCHEMAS: Record<string, BlockSchema> = {
  PageHeader: {
    label: { ar: 'رأس الصفحة (ليلي)', fr: 'En-tête de page (nuit)' },
    fields: {
      eyebrow: { kind: 'text', label: 'Eyebrow', max: 80 },
      title: { kind: 'textarea', label: 'Title', max: 160 },
      subtitle: { kind: 'textarea', label: 'Subtitle', max: 400 },
      primary: { kind: 'link', label: 'Button (optional)' },
    },
    defaults: { eyebrow: '', title: 'AUBE DZ', subtitle: '', primary: emptyLink },
  },
  Hero: {
    label: { ar: 'الواجهة الرئيسية', fr: 'Bandeau principal' },
    fields: {
      eyebrow: { kind: 'text', label: 'Eyebrow', max: 80 },
      title: { kind: 'textarea', label: 'Title', max: 160 },
      subtitle: { kind: 'textarea', label: 'Subtitle', max: 400 },
      primary: { kind: 'link', label: 'Primary button' },
      secondary: { kind: 'link', label: 'Secondary button' },
      imageId: { kind: 'media', label: 'Image' },
      showPhoneMockup: { kind: 'boolean', label: 'Phone mockup' },
      background: { kind: 'select', label: 'Background', options: ['night', 'indigo', 'mist'] },
    },
    defaults: { eyebrow: '', title: 'AUBE DZ', subtitle: '', primary: { kind: 'page', value: 'join', label: '' }, secondary: emptyLink, imageId: '', showPhoneMockup: true, background: 'night' },
  },
  RichText: {
    label: { ar: 'نص منسق', fr: 'Texte riche' },
    fields: {
      source: { kind: 'richtext', label: 'Text', max: 20000 },
      width: { kind: 'select', label: 'Width', options: ['narrow', 'wide'] },
      variant: { kind: 'select', label: 'Style', options: ['plain', 'callout'] },
      background: bg2,
    },
    defaults: { source: '## …', width: 'narrow', variant: 'plain', background: 'white' },
  },
  ServicesGrid: {
    label: { ar: 'شبكة الخدمات', fr: 'Grille des services' },
    fields: {
      eyebrow: { kind: 'text', label: 'Eyebrow', max: 80 },
      title: { kind: 'text', label: 'Title', max: 160 },
      subtitle: { kind: 'textarea', label: 'Subtitle', max: 400 },
      layout: { kind: 'select', label: 'Layout', options: ['cards3', 'detailed2'] },
      services: {
        kind: 'array',
        label: 'Services (empty = all)',
        max: 10,
        item: { code: { kind: 'service', label: 'Service' }, points: { kind: 'textarea', label: 'Key points (one per line, detailed layout)', max: 400 } },
      },
      showRequestButton: { kind: 'boolean', label: '"Request this service" button' },
      background: bg2,
    },
    defaults: { eyebrow: '', title: '', subtitle: '', layout: 'cards3', services: [], showRequestButton: true, background: 'mist' },
  },
  FeatureCards: {
    label: { ar: 'بطاقات المزايا / القيم', fr: 'Cartes avantages / valeurs' },
    fields: {
      eyebrow: { kind: 'text', label: 'Eyebrow', max: 80 },
      title: { kind: 'text', label: 'Title', max: 160 },
      subtitle: { kind: 'textarea', label: 'Subtitle', max: 400 },
      columns: { kind: 'select', label: 'Columns', options: ['2', '3', '4', '5'] },
      items: {
        kind: 'array',
        label: 'Cards',
        max: 10,
        item: {
          icon: { kind: 'icon', label: 'Icon' },
          title: { kind: 'text', label: 'Title', max: 80 },
          subtitle: { kind: 'text', label: 'Subtitle', max: 80 },
          text: { kind: 'textarea', label: 'Text', max: 400 },
        },
      },
      background: bg2,
    },
    defaults: { eyebrow: '', title: '', subtitle: '', columns: '4', items: [], background: 'white' },
  },
  JoinCards: {
    label: { ar: 'بطاقات الانضمام (الفئات)', fr: 'Cartes « Rejoignez-nous »' },
    fields: {
      eyebrow: { kind: 'text', label: 'Eyebrow', max: 80 },
      title: { kind: 'text', label: 'Title', max: 160 },
      subtitle: { kind: 'textarea', label: 'Subtitle', max: 400 },
      layout: { kind: 'select', label: 'Layout', options: ['grid4', 'detailed2'] },
      details: {
        kind: 'array',
        label: 'Card details per category (detailed layout)',
        max: 20,
        item: {
          code: { kind: 'category', label: 'Category' },
          duration: { kind: 'text', label: 'Estimated time (e.g. 5 min)', max: 40 },
          who: { kind: 'textarea', label: 'Who is it for?', max: 300 },
          needs: { kind: 'textarea', label: 'What you will need', max: 300 },
        },
      },
      background: bg2,
    },
    defaults: { eyebrow: '', title: '', subtitle: '', layout: 'grid4', details: [], background: 'white' },
  },
  ProcessSteps: {
    label: { ar: 'خطوات العمل', fr: 'Étapes' },
    fields: {
      eyebrow: { kind: 'text', label: 'Eyebrow', max: 80 },
      title: { kind: 'text', label: 'Title', max: 160 },
      subtitle: { kind: 'textarea', label: 'Subtitle', max: 400 },
      layout: { kind: 'select', label: 'Layout', options: ['cards', 'timeline'] },
      steps: {
        kind: 'array',
        label: 'Steps (3–7)',
        max: 7,
        item: {
          title: { kind: 'text', label: 'Title', max: 80 },
          text: { kind: 'textarea', label: 'Text (cards layout)', max: 300 },
          duration: { kind: 'text', label: 'Duration (timeline)', max: 60 },
          client: { kind: 'textarea', label: 'What the client provides (timeline)', max: 300 },
          aube: { kind: 'textarea', label: 'What AUBE DZ does (timeline)', max: 300 },
        },
      },
      highlightLast: { kind: 'boolean', label: 'Highlight last step' },
      background: bg2,
    },
    defaults: { eyebrow: '', title: '', subtitle: '', layout: 'cards', steps: [], highlightLast: true, background: 'mist' },
  },
  ImageText: {
    label: { ar: 'صورة ونص', fr: 'Image + texte' },
    fields: {
      eyebrow: { kind: 'text', label: 'Eyebrow', max: 80 },
      title: { kind: 'text', label: 'Title', max: 160 },
      text: { kind: 'richtext', label: 'Text', max: 4000 },
      imageId: { kind: 'media', label: 'Image' },
      side: { kind: 'select', label: 'Image side', options: ['start', 'end'] },
      showContacts: { kind: 'boolean', label: 'Show phone cards' },
      background: bg2,
    },
    defaults: { eyebrow: '', title: '', text: '', imageId: '', side: 'end', showContacts: false, background: 'white' },
  },
  CtaBand: {
    label: { ar: 'شريط دعوة للعمل', fr: "Bandeau d'appel à l'action" },
    fields: {
      title: { kind: 'text', label: 'Title', max: 160 },
      text: { kind: 'textarea', label: 'Text', max: 400 },
      primary: { kind: 'link', label: 'Primary button' },
      secondary: { kind: 'link', label: 'Secondary button' },
      variant: { kind: 'select', label: 'Style', options: ['indigo', 'night', 'soft', 'strip'] },
    },
    defaults: { title: '', text: '', primary: { kind: 'page', value: 'join', label: '' }, secondary: emptyLink, variant: 'indigo' },
  },
  FormEmbed: {
    label: { ar: 'نموذج', fr: 'Formulaire' },
    fields: { categoryCode: { kind: 'category', label: 'Form' } },
    defaults: { categoryCode: 'SERVICE_REQUEST' },
  },
  FaqAccordion: {
    label: { ar: 'أسئلة شائعة', fr: 'FAQ' },
    fields: {
      eyebrow: { kind: 'text', label: 'Eyebrow', max: 80 },
      title: { kind: 'text', label: 'Title', max: 160 },
      items: { kind: 'array', label: 'Questions', max: 30, item: { question: { kind: 'text', label: 'Question', max: 200 }, answer: { kind: 'richtext', label: 'Answer', max: 2000 } } },
      background: bg2,
    },
    defaults: { eyebrow: '', title: '', items: [], background: 'white' },
  },
  ContactCards: {
    label: { ar: 'بطاقات الاتصال', fr: 'Cartes contact' },
    fields: {
      eyebrow: { kind: 'text', label: 'Eyebrow', max: 80 },
      title: { kind: 'text', label: 'Title', max: 160 },
      layout: { kind: 'select', label: 'Layout', options: ['simple', 'office'] },
      whatsappNote: { kind: 'text', label: 'WhatsApp card note', max: 120 },
      phoneFrNote: { kind: 'text', label: 'France phone card note', max: 120 },
      officeEyebrow: { kind: 'text', label: 'Office eyebrow', max: 80 },
      officeTitle: { kind: 'text', label: 'Office title', max: 120 },
      hoursTitle: { kind: 'text', label: 'Opening hours title', max: 120 },
      hours: { kind: 'textarea', label: 'Opening hours (one line each)', max: 400 },
      mapTitle: { kind: 'text', label: 'Map panel title', max: 120 },
      mapLink: { kind: 'link', label: 'Map link (https)' },
      background: bg2,
    },
    defaults: {
      eyebrow: '',
      title: '',
      layout: 'simple',
      whatsappNote: '',
      phoneFrNote: '',
      officeEyebrow: '',
      officeTitle: '',
      hoursTitle: '',
      hours: '',
      mapTitle: '',
      mapLink: emptyLink,
      background: 'mist',
    },
  },
  StatsBand: {
    label: { ar: 'أرقام', fr: 'Chiffres' },
    fields: { items: { kind: 'array', label: 'Figures (max 4)', max: 4, item: { value: { kind: 'text', label: 'Value', max: 20 }, label: { kind: 'text', label: 'Label', max: 60 } } } },
    defaults: { items: [] },
  },
  Testimonials: {
    label: { ar: 'شهادات', fr: 'Témoignages' },
    fields: {
      title: { kind: 'text', label: 'Title', max: 160 },
      items: {
        kind: 'array',
        label: 'Testimonials (consent required)',
        max: 6,
        item: { quote: { kind: 'textarea', label: 'Quote', max: 500 }, name: { kind: 'text', label: 'Name', max: 80 }, role: { kind: 'text', label: 'Role', max: 80 }, imageId: { kind: 'media', label: 'Photo' } },
      },
    },
    defaults: { title: '', items: [] },
  },
  Spacer: {
    label: { ar: 'فاصل', fr: 'Espace / séparateur' },
    fields: { size: { kind: 'select', label: 'Size', options: ['sm', 'md', 'lg'] }, divider: { kind: 'boolean', label: 'Line' } },
    defaults: { size: 'md', divider: false },
  },
  Columns: {
    label: { ar: 'أعمدة', fr: 'Colonnes' },
    fields: {
      columns: { kind: 'select', label: 'Columns', options: ['2', '3'] },
      col1: { kind: 'slot', label: 'Column 1' },
      col2: { kind: 'slot', label: 'Column 2' },
      col3: { kind: 'slot', label: 'Column 3' },
    },
    defaults: { columns: '2', col1: [], col2: [], col3: [] },
  },
};

export const BLOCK_TYPES = Object.keys(BLOCK_SCHEMAS);
