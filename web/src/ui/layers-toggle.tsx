/** Keep the disclosure and its aria-controls target on the initial map.
 * Load the panel only when opened and retain its state across later toggles. */
import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useApp } from './context.js';
import { LAYERS_PANEL_ID, layersPanelOpen, setLayersPanelOpen } from './layers.js';
import { playbackPanelOpen } from './playback.js';

export function LayersToggle() {
  const { messages } = useApp();
  const open = layersPanelOpen.value;
  return (
    <button
      type="button"
      class="map-control"
      aria-expanded={open}
      aria-controls={LAYERS_PANEL_ID}
      onClick={() => {
        // One panel hangs under the controls at a time (V2-A1).
        if (!open) playbackPanelOpen.value = false;
        setLayersPanelOpen(!open);
      }}
    >
      {messages.layers.toggle}
    </button>
  );
}

export function LayersPanelHost() {
  const { messages } = useApp();
  const open = layersPanelOpen.value;
  const [Panel, setPanel] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open || Panel !== null) return;
    let active = true;
    setFailed(false);
    void import('./layers-panel.js').then(
      (module) => {
        if (active) setPanel(() => module.LayersPanel);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [open, Panel]);
  if (Panel !== null) return <Panel />;
  return (
    <>
      <section hidden id={LAYERS_PANEL_ID} aria-label={messages.layers.panelLabel} />
      {open && (
        <p class="layers-panel" role="status">
          {failed ? messages.layers.unavailable : messages.layers.loading}
        </p>
      )}
    </>
  );
}
