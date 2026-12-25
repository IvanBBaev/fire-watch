/** Slot 200: the protected-site note (`protected-site-note.tsx`), hidden at launch (R5-UX-6). */

import { ProtectedSiteNote } from '../protected-site-note.js';
import { showsTool } from '../../../core/config.js';
import { useApp } from '../../context.js';
import type { EventSectionProps } from './registry.js';

export default function ProtectedSiteSection({ event, detail }: EventSectionProps) {
  const { config } = useApp();
  if (!showsTool(config, 'protected_sites')) return null;
  return (
    <ProtectedSiteNote
      event={event}
      positions={detail.kind === 'ready' ? detail.summary.positions : null}
    />
  );
}
