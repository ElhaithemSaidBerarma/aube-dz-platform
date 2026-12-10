import { Fragment, type ComponentType, type ReactNode } from 'react';
import { BLOCK_SCHEMAS } from '@aube/shared';
import { COMPONENTS } from './registry';

/** Puck data shape (subset we use). */
export interface PuckItem {
  type: string;
  props: Record<string, unknown> & { id?: string };
}
export interface PuckData {
  content: PuckItem[];
  root: { props?: Record<string, unknown> };
  zones?: Record<string, PuckItem[]>;
}

/**
 * Static renderer used by the worker (SSR) and the public preview.
 * Same output as Puck's <Render>, without shipping the editor: slot props are turned into
 * components, unknown block types are skipped (the API already rejects them on save).
 */
export function renderItems(items: PuckItem[] | undefined): ReactNode {
  return (items ?? []).map((item, i) => {
    const schema = BLOCK_SCHEMAS[item.type];
    const C = (COMPONENTS as Record<string, unknown>)[item.type] as ComponentType<Record<string, unknown>> | undefined;
    if (!schema || !C) return null;
    const props: Record<string, unknown> = { ...schema.defaults, ...item.props };
    for (const [k, f] of Object.entries(schema.fields)) {
      if (f.kind === 'slot') {
        const children = (item.props[k] as PuckItem[] | undefined) ?? [];
        props[k] = function Slot() {
          return <>{renderItems(children)}</>;
        };
      }
    }
    return (
      <Fragment key={(item.props.id as string) ?? i}>
        <C {...props} />
      </Fragment>
    );
  });
}

export function PageContent({ data }: { data: PuckData }) {
  return <>{renderItems(data.content)}</>;
}
