/**
 * R5-UX-6: the event page's three hidden notes. Each note is replaced by a marker, so the
 * test sees the switch alone and not whether the note has data to show.
 */

import prerender from 'preact-iso/prerender';
import type { FunctionComponent } from 'preact';
import type { LaunchTool } from '@fire-watch/contracts';
import { LAUNCH_TOOLS } from '@fire-watch/contracts';
import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_CONFIG } from '../../core/config.js';
import type { AppServices } from '../context.js';
import { AppContext } from '../context.js';
import ProtectedSiteSection from './sections/200-protected-site.section.js';
import LandCoverSection from './sections/300-land-cover.section.js';
import LightningSection from './sections/400-lightning.section.js';
import type { EventSectionProps } from './sections/registry.js';

vi.mock('./protected-site-note.js', () => ({ ProtectedSiteNote: () => <p>note</p> }));
vi.mock('./land-cover-note.js', () => ({ LandCoverNote: () => <p>note</p> }));
vi.mock('./lightning-context-note.js', () => ({ LightningContextNote: () => <p>note</p> }));

const props = { event: { id: 'e1' }, detail: { kind: 'loading' } } as unknown as EventSectionProps;

async function render(
  Section: FunctionComponent<EventSectionProps>,
  launchTools: readonly LaunchTool[],
): Promise<string> {
  const services = { config: { ...DEFAULT_CONFIG, launchTools } } as unknown as AppServices;
  const { html } = await prerender(
    <AppContext.Provider value={services}>
      <Section {...props} />
    </AppContext.Provider>,
  );
  return html;
}

describe('hidden event notes', () => {
  it.each([
    ['protected_sites', ProtectedSiteSection],
    ['land_cover', LandCoverSection],
    ['lightning', LightningSection],
  ] as const)('shows the %s note only when its own tool is listed', async (tool, Section) => {
    expect(await render(Section, [])).not.toContain('note');
    expect(
      await render(
        Section,
        LAUNCH_TOOLS.filter((other) => other !== tool),
      ),
    ).not.toContain('note');
    expect(await render(Section, [tool])).toContain('<p>note</p>');
  });
});
