/** Slot 300: the land-cover note (`land-cover-note.tsx`), hidden at launch (R5-UX-6). */

import { LandCoverNote } from '../land-cover-note.js';
import { showsTool } from '../../../core/config.js';
import { useApp } from '../../context.js';
import type { EventSectionProps } from './registry.js';

export default function LandCoverSection({ event, detail }: EventSectionProps) {
  const { config } = useApp();
  if (!showsTool(config, 'land_cover')) return null;
  return (
    <LandCoverNote
      event={event}
      positions={detail.kind === 'ready' ? detail.summary.positions : null}
    />
  );
}
