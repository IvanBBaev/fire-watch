/** Slot 400: the lightning context note (`lightning-context-note.tsx`), hidden at launch (R5-UX-6). */

import { LightningContextNote } from '../lightning-context-note.js';
import { showsTool } from '../../../core/config.js';
import { useApp } from '../../context.js';
import type { EventSectionProps } from './registry.js';

export default function LightningSection({ event }: EventSectionProps) {
  const { config } = useApp();
  if (!showsTool(config, 'lightning')) return null;
  return <LightningContextNote eventId={event.id} />;
}
