import { describe, expect, it } from 'vitest';
import { sanitizePuckData, priceWarnings } from './sanitize';

const ctx = { mediaIds: new Set(['11111111-1111-4111-8111-111111111111']), serviceCodes: new Set(['DOMICILIATION']), categoryCodes: new Set(['EXPERT']), pageSlugs: new Set(['home', 'join']) };

describe('page-content sanitization (CMS-07)', () => {
  it('strips script and event-handler payloads from every text prop', () => {
    const out = sanitizePuckData(
      {
        content: [
          {
            type: 'Hero',
            props: { id: 'h1', title: '<script>alert(1)</script>Titre', subtitle: '<img src=x onerror=alert(1)>Sous-titre', primary: { kind: 'page', value: 'join', label: '<b>Go</b>' } },
          },
          { type: 'RichText', props: { source: 'Hello <iframe src="https://evil"></iframe> [x](javascript:alert(1)) [ok](/ar/join/)' } },
        ],
        root: { props: { title: '<svg onload=alert(1)>' } },
      },
      ctx,
    );
    const json = JSON.stringify(out);
    expect(json).not.toMatch(/<script|onerror|onload|<iframe|javascript:|<img|<svg/i);
    expect(out.content[0].props.title).toBe('Titre');
    expect(out.content[1].props.source).toContain('[ok](/ar/join/)');
  });

  it('rejects unknown block types (no raw HTML / embed block)', () => {
    expect(() => sanitizePuckData({ content: [{ type: 'RawHtml', props: { html: '<p>' } }], root: {} }, ctx)).toThrow();
  });

  it('drops unknown props and invalid references, keeps allow-listed values', () => {
    const out = sanitizePuckData(
      {
        content: [
          { type: 'Hero', props: { id: 'h', title: 'T', style: 'color:red', background: 'neon', imageId: 'not-a-media', primary: { kind: 'url', value: 'http://insecure', label: 'x' } } },
          { type: 'FormEmbed', props: { categoryCode: 'HACKED' } },
        ],
        root: {},
      },
      ctx,
    );
    const hero = out.content[0].props as Record<string, unknown>;
    expect(hero.style).toBeUndefined();
    expect(hero.background).toBe('night');
    expect(hero.imageId).toBe('');
    expect((hero.primary as { value: string }).value).toBe('');
    expect(out.content[1].props.categoryCode).toBe('EXPERT');
  });

  it('limits nesting depth of slots', () => {
    const deep = { type: 'Columns', props: { col1: [{ type: 'Columns', props: { col1: [{ type: 'Columns', props: { col1: [{ type: 'Spacer', props: {} }] } }] } }] } };
    const out = sanitizePuckData({ content: [deep], root: {} }, ctx);
    const l2 = ((out.content[0].props.col1 as Array<{ props: { col1: Array<{ props: { col1: unknown[] } }> } }>)[0].props.col1[0].props.col1);
    expect(l2).toEqual([]);
  });

  it('warns on prices in text', () => {
    expect(priceWarnings({ a: 'à partir de 15 000 DA' })).toBe(true);
    expect(priceWarnings({ a: 'السعر 5000 دج' })).toBe(true);
    expect(priceWarnings({ a: 'Domiciliation à Alger' })).toBe(false);
  });
});
