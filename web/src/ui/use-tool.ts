/**
 * A tool hidden at launch (R5-UX-6), fetched only when the server switches it on. Until
 * then neither the control nor the code behind it is on the first-render path (CI-12). A
 * chunk that will not arrive leaves the slot empty.
 */

import { useEffect, useState } from 'preact/hooks';

import type { LaunchTool } from '@fire-watch/contracts';

import { showsTool } from '../core/config.js';
import { useApp } from './context.js';

export function useTool<Module>(tool: LaunchTool, load: () => Promise<Module>): Module | null {
  const { config } = useApp();
  const shown = showsTool(config, tool);
  const [module, setModule] = useState<Module | null>(null);
  useEffect(() => {
    let live = true;
    if (shown) {
      load().then(
        (loaded) => {
          if (live) setModule(() => loaded);
        },
        () => {},
      );
    }
    return () => {
      live = false;
    };
  }, [shown]);
  return shown ? module : null;
}
