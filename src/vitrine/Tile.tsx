import type { ReactNode } from 'react';
import type { PanelId } from './layout';

export function Tile({
  id,
  children,
  kind = '',
  label,
}: {
  id: PanelId;
  children: ReactNode;
  kind?: string;
  label?: string;
}) {
  return (
    <section
      aria-label={label}
      data-slot={id}
      className={'vt-panel ' + (kind ? 'workspace ' + kind : id)}
    >
      {children}
    </section>
  );
}
