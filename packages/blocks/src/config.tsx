import type { Config, Field, Fields } from '@puckeditor/core';
import { BLOCK_ICONS, BLOCK_SCHEMAS, LINK_KINDS, type BlockField } from '@aube/shared';
import { COMPONENTS } from './registry';

/** Custom fields supplied by the admin app (media picker, reference pickers). */
export interface FieldOverrides {
  media?: Field<string>;
  service?: Field<string>;
  category?: Field<string>;
  page?: Field<string>;
  labels?: (key: string, fallback: string) => string;
}

function toField(f: BlockField, o: FieldOverrides): Field<any> {
  const label = o.labels ? o.labels(f.label, f.label) : f.label;
  switch (f.kind) {
    case 'text':
      return { type: 'text', label };
    case 'textarea':
      return { type: 'textarea', label };
    case 'richtext':
      return { type: 'textarea', label: `${label} (## titre, **gras**, - liste, [lien](/ar/...))` };
    case 'select':
      return { type: 'select', label, options: f.options.map((v) => ({ label: v, value: v })) };
    case 'boolean':
      return {
        type: 'radio',
        label,
        options: [
          { label: 'Oui / نعم', value: true },
          { label: 'Non / لا', value: false },
        ],
      };
    case 'icon':
      return { type: 'select', label, options: BLOCK_ICONS.map((v) => ({ label: v, value: v })) };
    case 'media':
      return o.media ? ({ ...(o.media as object), label } as Field<any>) : { type: "text", label };
    case 'service':
      return o.service ? ({ ...(o.service as object), label } as Field<any>) : { type: "text", label };
    case 'category':
      return o.category ? ({ ...(o.category as object), label } as Field<any>) : { type: "text", label };
    case 'link':
      return {
        type: 'object',
        label,
        objectFields: {
          kind: { type: 'select', label: 'Type', options: LINK_KINDS.map((v) => ({ label: v, value: v })) },
          value: { type: 'text', label: 'page slug / form code / https URL' },
          label: { type: 'text', label: 'Label' },
        },
      };
    case 'array': {
      const arrayFields: Fields = {};
      for (const [k, sub] of Object.entries(f.item)) arrayFields[k] = toField(sub, o) as any;
      const first = Object.keys(f.item)[0];
      return {
        type: 'array',
        label,
        max: f.max,
        arrayFields,
        defaultItemProps: Object.fromEntries(Object.entries(f.item).map(([k, s]) => [k, s.kind === 'icon' ? 'star' : ''])),
        getItemSummary: (item: Record<string, unknown>, i?: number) => String(item?.[first] || `#${(i ?? 0) + 1}`),
      } as Field<any>;
    }
    case 'slot':
      return { type: 'slot', label } as Field<any>;
  }
}

/** Puck config built from the shared allow-list: no block outside BLOCK_SCHEMAS exists in the editor. */
export function buildPuckConfig(o: FieldOverrides = {}, lang: 'ar' | 'fr' = 'fr'): Config {
  const components: Config['components'] = {};
  for (const [type, schema] of Object.entries(BLOCK_SCHEMAS)) {
    const fields: Fields = {};
    for (const [k, f] of Object.entries(schema.fields)) fields[k] = toField(f, o) as any;
    const C = (COMPONENTS as Record<string, React.ComponentType<any>>)[type];
    components[type] = {
      label: schema.label[lang],
      fields,
      defaultProps: schema.defaults as any,
      render: (props: any) => <C {...props} />,
    };
  }
  return {
    components,
    categories: {
      layout: { title: lang === 'ar' ? 'هيكلة' : 'Mise en page', components: ['PageHeader', 'Hero', 'CtaBand', 'Columns', 'Spacer'] },
      content: { title: lang === 'ar' ? 'محتوى' : 'Contenu', components: ['RichText', 'FeatureCards', 'ProcessSteps', 'ImageText', 'FaqAccordion', 'StatsBand', 'Testimonials'] },
      platform: { title: 'AUBE DZ', components: ['ServicesGrid', 'JoinCards', 'FormEmbed', 'ContactCards'] },
    },
    root: { fields: { title: { type: 'text', label: lang === 'ar' ? 'عنوان الصفحة' : 'Titre de la page' } } },
  } as Config;
}
