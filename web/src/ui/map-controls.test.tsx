/**
 * The camera controls, mounted for real: 07-product-ux §5.9.1 allows a location request
 * only as the answer to a press of the locate control. A server render cannot prove that —
 * effects never run there — so these tests mount the component into a minimal document,
 * flush its effects with `act`, and count what reached the geolocator.
 *
 * The document below is the smallest one Preact's DOM diff needs (elements, text, the
 * child-list walk, attributes and listeners). It is not a browser; the browser half of
 * the guarantee — no permission prompt on load, a working control on click — is the
 * cold-load e2e (`web/e2e/cold-load.e2e.ts`).
 */

import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_CONFIG } from '../core/config.js';
import { MAX_MEASURE_POINTS } from '../core/geo/measure.js';
import en from '../core/i18n/en.js';
import type { GeoFixOutcome } from '../core/ports.js';
import type { FireEventStore, MeasureOverlay } from '../core/types.js';
import { cameraRequest, requestCamera } from './camera-request.js';
import { AppContext } from './context.js';
import type { AppServices } from './context.js';
import { HOME_CAMERA } from './map-camera.js';
import { MapControls } from './map-controls.js';
import { MeasurePanel } from './measure-panel.js';

class FakeNode {
  parentNode: FakeElement | null = null;

  get nextSibling(): FakeNode | null {
    const siblings = this.parentNode?.childNodes ?? [];
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }

  remove(): void {
    this.parentNode?.removeChild(this);
  }
}

class FakeText extends FakeNode {
  readonly nodeType = 3;

  constructor(public data: string) {
    super();
  }

  get textContent(): string {
    return this.data;
  }
}

type Listener = (this: FakeElement, event: { readonly type: string }) => void;

class FakeElement extends FakeNode {
  readonly nodeType = 1;
  readonly localName: string;
  readonly childNodes: FakeNode[] = [];
  readonly attributes = new Map<string, string>();
  readonly listeners = new Map<string, Listener[]>();
  readonly style: Record<string, unknown> = { setProperty: () => {} };
  // Present so Preact registers `onClick` as the native lower-case `click` event.
  onclick: null = null;
  onchange: null = null;

  constructor(tag: string) {
    super();
    this.localName = tag.toLowerCase();
  }

  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null;
  }

  get textContent(): string {
    return this.childNodes.map((child) => (child as FakeText | FakeElement).textContent).join('');
  }

  insertBefore(node: FakeNode, reference: FakeNode | null): FakeNode {
    node.remove();
    const index = reference === null ? -1 : this.childNodes.indexOf(reference);
    this.childNodes.splice(index === -1 ? this.childNodes.length : index, 0, node);
    node.parentNode = this;
    return node;
  }

  appendChild(node: FakeNode): FakeNode {
    return this.insertBefore(node, null);
  }

  removeChild(node: FakeNode): FakeNode {
    const index = this.childNodes.indexOf(node);
    if (index !== -1) this.childNodes.splice(index, 1);
    node.parentNode = null;
    return node;
  }

  setAttribute(name: string, value: unknown): void {
    this.attributes.set(name, String(value));
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  removeEventListener(type: string, listener: Listener): void {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((registered) => registered !== listener),
    );
  }

  click(): void {
    this.dispatch('click');
  }

  dispatch(type: 'click' | 'change'): void {
    // Called with the element as `this`, as a browser does: Preact's proxy reads its
    // handlers off the element it is attached to.
    for (const listener of this.listeners.get(type) ?? []) listener.call(this, { type });
  }

  findAll(predicate: (element: FakeElement) => boolean): FakeElement[] {
    const found: FakeElement[] = [];
    for (const child of this.childNodes) {
      if (!(child instanceof FakeElement)) continue;
      if (predicate(child)) found.push(child);
      found.push(...child.findAll(predicate));
    }
    return found;
  }
}

const fakeDocument = {
  createElement: (tag: string) => new FakeElement(tag),
  createElementNS: (_namespace: string, tag: string) => new FakeElement(tag),
  createTextNode: (data: string) => new FakeText(data),
};

const hasClass = (name: string) => (element: FakeElement) =>
  (element.getAttribute('class') ?? '').split(' ').includes(name);

function services(locate: () => Promise<GeoFixOutcome>): AppServices {
  return {
    // The F4 VIIRS note reads `sources`; an empty list renders no note.
    store: {
      state: () => ({ sources: [] }),
      subscribe: () => () => {},
    } as unknown as FireEventStore,
    clock: { epochNow: () => 0, monotonicNow: () => 0 },
    serverNow: () => 0,
    config: DEFAULT_CONFIG,
    geolocator: { locate },
    locale: 'en',
    messages: en,
    setLocale: () => {},
  };
}

describe('MeasurePanel — live map drawing', () => {
  it('disables adding a map centre at the drawing limit and resumes after undo or a mode change', async () => {
    vi.stubGlobal('document', fakeDocument);
    const container = new FakeElement('div');
    let drawing: MeasureOverlay | null = null;
    try {
      await act(() => {
        render(
          <AppContext.Provider value={services(vi.fn())}>
            <MeasurePanel
              id="measure"
              open
              centre={{ lon: 23, lat: 42 }}
              candidates={[]}
              onDrawing={(overlay) => {
                drawing = overlay;
              }}
            />
          </AppContext.Provider>,
          container as unknown as Element,
        );
      });
      const button = (label: string) =>
        container.findAll((node) => node.localName === 'button' && node.textContent === label)[0]!;
      const disabled = () => button(en.measure.addCentre).getAttribute('disabled') !== null;
      const choose = (mode: string) =>
        act(() =>
          container.findAll((node) => node.getAttribute('value') === mode)[0]!.dispatch('change'),
        );
      await act(() => {
        for (let i = 0; i < MAX_MEASURE_POINTS - 1; i++)
          drawing!.onPick({ lon: 24 + i / 1000, lat: 43 });
      });
      expect(disabled()).toBe(false);
      await act(() => button(en.measure.addCentre).click());
      expect(disabled()).toBe(true);
      await choose('area');
      expect(disabled()).toBe(true);
      await act(() => button(en.measure.undo).click());
      expect(disabled()).toBe(false);
      await act(() => button(en.measure.addCentre).click());
      expect(disabled()).toBe(true);
      await choose('nearest');
      expect(disabled()).toBe(false);
    } finally {
      render(null, container as unknown as Element);
      vi.unstubAllGlobals();
    }
  });

  it('moves both the target and the link when the nearest fire keeps its ID', async () => {
    vi.stubGlobal('document', fakeDocument);
    const container = new FakeElement('div');
    const app = services(vi.fn());
    const drawings: MeasureOverlay[] = [];
    const onDrawing = (overlay: MeasureOverlay | null) => {
      if (overlay) drawings.push(overlay);
    };
    const mount = (lon: number, lat: number) =>
      act(() => {
        render(
          <AppContext.Provider value={app}>
            <MeasurePanel
              id="measure"
              open
              centre={null}
              candidates={[{ id: 'fire', place: 'Place', lon, lat }]}
              onDrawing={onDrawing}
            />
          </AppContext.Provider>,
          container as unknown as Element,
        );
      });
    try {
      await mount(24, 42);
      const nearest = container.findAll((node) => node.getAttribute('value') === 'nearest')[0]!;
      await act(() => nearest.dispatch('change'));
      await act(() => drawings.at(-1)!.onPick({ lon: 23, lat: 42 }));
      const expectTarget = (lon: number, lat: number) => {
        const { features } = drawings.at(-1)!.collection;
        expect(
          features.find((feature) => feature.properties.role === 'target')?.geometry.coordinates,
        ).toEqual([lon, lat]);
        expect(
          features.find((feature) => feature.properties.role === 'link')?.geometry.coordinates,
        ).toEqual([
          [23, 42],
          [lon, lat],
        ]);
      };
      expectTarget(24, 42);
      await mount(25, 42);
      expectTarget(25, 42);
      await mount(25, 43);
      expectTarget(25, 43);
    } finally {
      render(null, container as unknown as Element);
      vi.unstubAllGlobals();
    }
  });
});

describe('MapControls — location only on a press (07-product-ux §5.9.1)', () => {
  let container: FakeElement;

  beforeEach(() => {
    vi.stubGlobal('document', fakeDocument);
    // A first visit: no `#map=` in the link (and no storage, so no remembered frame) —
    // exactly the case the removed automatic attempt fired on.
    vi.stubGlobal('location', { hash: '', pathname: '/' });
    container = new FakeElement('div');
  });

  afterEach(() => {
    render(null, container as unknown as Element);
    cameraRequest.value = null;
    vi.unstubAllGlobals();
  });

  async function mount(locate: () => Promise<GeoFixOutcome>, onMove = vi.fn()): Promise<void> {
    await act(() => {
      render(
        <AppContext.Provider value={services(locate)}>
          <MapControls onMove={onMove} />
        </AppContext.Provider>,
        container as unknown as Element,
      );
    });
  }

  function pendingLocation() {
    let finish!: (result: GeoFixOutcome) => void;
    const result = new Promise<GeoFixOutcome>((resolve) => {
      finish = resolve;
    });
    return { result, finish };
  }

  function locateButton(): FakeElement {
    const button = container
      .findAll(hasClass('map-control'))
      .find((element) => element.textContent === en.mapControls.locate);
    if (button === undefined) throw new Error('the locate control is missing');
    return button;
  }

  /** Press, then let the geolocator's promise and the re-render it causes settle. */
  async function press(button: FakeElement): Promise<void> {
    await act(async () => {
      button.click();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    });
  }

  const statusLine = (): string =>
    container.findAll(hasClass('map-controls-status'))[0]?.textContent ?? '';

  it('shows only the launch list of controls by default (R5-UX-6)', async () => {
    await mount(() => Promise.resolve<GeoFixOutcome>({ kind: 'denied' }));
    expect(container.findAll(hasClass('map-control')).map((node) => node.textContent)).toEqual([
      en.mapControls.home,
      en.mapControls.locate,
      en.layers.toggle,
      en.playback.toggle,
    ]);
  });

  it('asks for no location on mount, with no link camera and no remembered frame', async () => {
    const locate = vi.fn(() => Promise.resolve<GeoFixOutcome>({ kind: 'denied' }));
    await mount(locate);
    // Past the 35 ms fallback Preact uses to run effects without requestAnimationFrame.
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));

    expect(locate).not.toHaveBeenCalled();
    expect(statusLine()).toBe('');
  });

  it('asks once per press, and answers a refusal out loud', async () => {
    const locate = vi.fn(() => Promise.resolve<GeoFixOutcome>({ kind: 'denied' }));
    await mount(locate);

    await press(locateButton());

    expect(locate).toHaveBeenCalledTimes(1);
    expect(statusLine()).toBe(en.mapControls.locationDenied);
  });

  it('keeps Home in control when an earlier location arrives during a retry', async () => {
    const first = pendingLocation();
    const retry = pendingLocation();
    const onMove = vi.fn();
    const locate = vi.fn().mockReturnValueOnce(first.result).mockReturnValueOnce(retry.result);
    await mount(locate, onMove);
    await press(locateButton());
    const home = container
      .findAll(hasClass('map-control'))
      .find((element) => element.textContent === en.mapControls.home);
    if (!home) throw new Error('the home control is missing');
    await press(home);
    expect(statusLine()).toBe('');
    expect(locateButton().getAttribute('disabled')).toBeNull();
    await press(locateButton());
    await act(async () => {
      first.finish({ kind: 'fix', lon: 23.32, lat: 42.7 });
      await first.result;
    });
    expect(onMove).toHaveBeenCalledExactlyOnceWith(HOME_CAMERA);
    expect(statusLine()).toBe(en.mapControls.locating);
    await act(async () => {
      retry.finish({ kind: 'denied' });
      await retry.result;
    });
    expect(statusLine()).toBe(en.mapControls.locationDenied);
  });

  it('keeps a repeated place selection ahead of a late fix and permits a new locate', async () => {
    const place = { lat: 42.15, lon: 24.75, zoom: 12 };
    requestCamera(place);
    const pending = pendingLocation();
    const fix = { kind: 'fix', lon: 23.32, lat: 42.7 } as const;
    const onMove = vi.fn();
    const locate = vi.fn().mockReturnValueOnce(pending.result).mockResolvedValueOnce(fix);
    await mount(locate, onMove);
    await press(locateButton());
    expect(statusLine()).toBe(en.mapControls.locating);
    await act(() => requestCamera(place));
    await act(async () => {
      pending.finish(fix);
      await pending.result;
    });
    expect(onMove).not.toHaveBeenCalled();
    expect(statusLine()).toBe('');
    expect(locateButton().getAttribute('disabled')).toBeNull();
    await press(locateButton());
    expect(onMove).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ lon: fix.lon, lat: fix.lat }),
    );
  });

  it('clears a stale location refusal when a search result is chosen', async () => {
    await mount(() => Promise.resolve({ kind: 'denied' }));
    await press(locateButton());
    expect(statusLine()).toBe(en.mapControls.locationDenied);
    await act(() => requestCamera({ lat: 42.15, lon: 24.75, zoom: 12 }));
    expect(statusLine()).toBe('');
  });

  it('ignores a fix after the controls unmount', async () => {
    const pending = pendingLocation();
    const onMove = vi.fn();
    await mount(() => pending.result, onMove);
    await press(locateButton());
    render(null, container as unknown as Element);
    pending.finish({ kind: 'fix', lon: 23.32, lat: 42.7 });
    await pending.result;
    expect(onMove).not.toHaveBeenCalled();
  });

  it('moves the camera to a fix the press asked for', async () => {
    const onMove = vi.fn();
    await mount(
      () => Promise.resolve<GeoFixOutcome>({ kind: 'fix', lon: 23.32, lat: 42.7 }),
      onMove,
    );

    await press(locateButton());

    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove.mock.calls[0]?.[0]).toMatchObject({ lon: 23.32, lat: 42.7 });
    expect(statusLine()).toBe('');
  });
});
