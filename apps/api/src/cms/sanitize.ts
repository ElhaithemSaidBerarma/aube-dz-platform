import sanitizeHtml from 'sanitize-html';
import { BLOCK_ICONS, BLOCK_SCHEMAS, LINK_KINDS, type BlockField } from '@aube/shared';
import { Problem } from '../core/errors';

/**
 * Server-side page-content sanitization (CMS-07, NFR-S15):
 * - only allow-listed block types; unknown props dropped;
 * - every string stripped of ALL HTML (blocks never render HTML; rich text is a markdown subset);
 * - links restricted to internal paths, https:, mailto:, tel: and https://wa.me/.
 */
const strip = (s: unknown, max: number) =>
  sanitizeHtml(String(s ?? ''), { allowedTags: [], allowedAttributes: {}, disallowedTagsMode: 'discard' })
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .slice(0, max);

const SAFE_HREF = /^(\/(?!\/)[^\s]*|https:\/\/[^\s]+|mailto:[^\s]+|tel:\+?[\d\s]+)$/;

function cleanRich(s: unknown, max: number): string {
  // markdown links: keep label, drop unsafe hrefs
  return strip(s, max).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, href: string) => (SAFE_HREF.test(href) ? `[${label}](${href})` : label));
}

export interface SanitizeContext {
  mediaIds: Set<string>;
  serviceCodes: Set<string>;
  categoryCodes: Set<string>;
  pageSlugs: Set<string>;
}

function cleanField(f: BlockField, v: unknown, ctx: SanitizeContext, path: string, depth: number): unknown {
  switch (f.kind) {
    case 'text':
    case 'textarea':
      return strip(v, f.max);
    case 'richtext':
      return cleanRich(v, f.max);
    case 'select':
      return f.options.includes(String(v)) ? String(v) : f.options[0];
    case 'boolean':
      return v === true || v === 'true';
    case 'icon':
      return (BLOCK_ICONS as readonly string[]).includes(String(v)) ? String(v) : 'star';
    case 'media':
      return v && ctx.mediaIds.has(String(v)) ? String(v) : '';
    case 'service':
      return ctx.serviceCodes.has(String(v)) ? String(v) : '';
    case 'category':
      return ctx.categoryCodes.has(String(v)) ? String(v) : [...ctx.categoryCodes][0] ?? '';
    case 'link': {
      const o = (v ?? {}) as Record<string, unknown>;
      const kind = (LINK_KINDS as readonly string[]).includes(String(o.kind)) ? String(o.kind) : 'none';
      let value = strip(o.value, 300).trim();
      if (kind === 'url' && !/^https:\/\/[^\s]+$/.test(value)) value = '';
      if (kind === 'page' && !ctx.pageSlugs.has(value)) value = ctx.pageSlugs.has(value) ? value : '';
      if (kind === 'form' && !ctx.categoryCodes.has(value)) value = '';
      return { kind, value, label: strip(o.label, 60) };
    }
    case 'array': {
      const arr = Array.isArray(v) ? v.slice(0, f.max) : [];
      return arr.map((item, i) => {
        const out: Record<string, unknown> = {};
        for (const [k, sub] of Object.entries(f.item)) out[k] = cleanField(sub, (item as Record<string, unknown>)?.[k], ctx, `${path}[${i}].${k}`, depth);
        return out;
      });
    }
    case 'slot':
      if (depth >= 2) return [];
      return cleanItems(v, ctx, depth + 1);
  }
}

function cleanItems(items: unknown, ctx: SanitizeContext, depth: number): Array<{ type: string; props: Record<string, unknown> }> {
  if (!Array.isArray(items)) return [];
  if (items.length > 60) throw new Problem(422, 'CONTENT_NOT_ALLOWED', 'too many blocks');
  return items.map((it, i) => {
    const type = String((it as { type?: unknown })?.type ?? '');
    const schema = BLOCK_SCHEMAS[type];
    if (!schema) throw new Problem(422, 'CONTENT_NOT_ALLOWED', `unknown block "${type.slice(0, 40)}"`);
    const props = ((it as { props?: Record<string, unknown> })?.props ?? {}) as Record<string, unknown>;
    const out: Record<string, unknown> = { id: /^[A-Za-z0-9_-]{1,80}$/.test(String(props.id)) ? String(props.id) : `${type}-${depth}-${i}-${Date.now().toString(36)}` };
    for (const [k, f] of Object.entries(schema.fields)) out[k] = cleanField(f, props[k] ?? schema.defaults[k], ctx, `${type}.${k}`, depth);
    return { type, props: out };
  });
}

export function sanitizePuckData(data: { content: unknown; root?: unknown }, ctx: SanitizeContext) {
  const rootProps = ((data.root as { props?: Record<string, unknown> })?.props ?? {}) as Record<string, unknown>;
  return {
    content: cleanItems(data.content, ctx, 0),
    root: { props: { title: strip(rootProps.title, 160) } },
  };
}

/** Warn when prices appear in text while FEATURE_SHOW_PRICES=false (docs/12 §12.7). */
export function priceWarnings(data: unknown): boolean {
  // no \b: it does not work after Arabic letters in JS regular expressions
  return /\d[\d\s.,]*\s?(DA|DZD|دج)(?![A-Za-z])|(?<![A-Za-z])(DA|DZD|دج)\s?\d/.test(JSON.stringify(data));
}
