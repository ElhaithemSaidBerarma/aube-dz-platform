import type { ReactNode } from 'react';

/**
 * Restricted rich text (docs/12 §12.3): a tiny markdown subset rendered to React elements.
 * Supported: "## " / "### " / "#### " headings, "- " lists, "1. " lists, **bold**, [label](href)
 * with internal paths, https:, mailto:, tel: and https://wa.me/ links. Raw HTML is never rendered.
 */
export const SAFE_LINK = /^(\/(?!\/)[^\s]*|https:\/\/[^\s]+|mailto:[^\s]+|tel:\+?[\d\s]+)$/;

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) out.push(<strong key={`${keyBase}-b${i++}`}>{m[1]}</strong>);
    else {
      const href = m[3];
      if (SAFE_LINK.test(href)) {
        const ext = href.startsWith('https://');
        out.push(
          <a key={`${keyBase}-a${i++}`} href={href} className="text-turquoise-text underline font-bold" {...(ext ? { rel: 'noopener noreferrer', target: '_blank' } : {})}>
            {m[2]}
          </a>,
        );
      } else out.push(m[2]);
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function RichTextView({ source, className }: { source: string; className?: string }) {
  const lines = (source ?? '').replace(/\r/g, '').split('\n');
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push(<p key={`p${blocks.length}`}>{inline(para.join(' '), `p${blocks.length}`)}</p>);
    para = [];
  };
  const flushList = () => {
    if (list) {
      const items = list.items.map((it, i) => <li key={i}>{inline(it, `l${blocks.length}-${i}`)}</li>);
      blocks.push(list.ordered ? <ol key={`o${blocks.length}`}>{items}</ol> : <ul key={`u${blocks.length}`}>{items}</ul>);
    }
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const h = /^(#{2,4})\s+(.*)$/.exec(line);
    const ul = /^\s*[-•]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (h) {
      flushPara();
      flushList();
      const level = h[1].length;
      const content = inline(h[2], `h${blocks.length}`);
      blocks.push(level === 2 ? <h2 key={`h${blocks.length}`}>{content}</h2> : level === 3 ? <h3 key={`h${blocks.length}`}>{content}</h3> : <h4 key={`h${blocks.length}`}>{content}</h4>);
    } else if (ul || ol) {
      flushPara();
      const ordered = !!ol;
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push((ul ?? ol)![1]);
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return <div className={className ?? 'adz-prose'}>{blocks}</div>;
}
