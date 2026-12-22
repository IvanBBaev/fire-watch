/**
 * Loads the event's detections file once per event version and reduces it to a
 * {@link DetectionSummary}. A missing template, a 404, a transport failure and an
 * empty file all answer `unavailable` — the page then says so instead of inventing
 * sensors or FRP.
 */

import { useEffect, useState } from 'preact/hooks';

import { isEventDetections } from '../../core/event-detections.js';
import { parseDetectionDetail, summariseDetections } from './detection-detail.js';
import type { DetectionSummary } from './detection-detail.js';

export type DetailState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly summary: DetectionSummary }
  | { readonly kind: 'unavailable' };

const UNAVAILABLE: DetailState = { kind: 'unavailable' };
const LOADING: DetailState = { kind: 'loading' };

/** The detections URL for one event, or `null` when detail is switched off. */
export function detectionsUrl(template: string | null, eventId: string): string | null {
  return template === null ? null : template.replace('{id}', encodeURIComponent(eventId));
}

/** A fetched body (or `null` for a non-OK answer) → the state the panel renders. */
export function detailStateOf(body: unknown, eventId: string): DetailState {
  if (!isEventDetections(body, eventId)) return UNAVAILABLE;
  const summary = summariseDetections(parseDetectionDetail(body));
  return summary === null ? UNAVAILABLE : { kind: 'ready', summary };
}

/** Bound the entire read, including the body. Superseded requests stay silent. */
export function requestDetectionSummary(
  url: string,
  eventId: string,
  publish: (detail: DetailState) => void,
  fetchImpl: typeof fetch = fetch,
): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const timer = setTimeout(() => {
    controller.abort();
    publish(UNAVAILABLE);
  }, 15_000);

  async function read(): Promise<DetailState> {
    const response = await fetchImpl(url, { signal });
    if (!response.ok || signal.aborted) return UNAVAILABLE;
    const body: unknown = await response.json();
    return signal.aborted ? UNAVAILABLE : detailStateOf(body, eventId);
  }
  void read()
    .catch(() => UNAVAILABLE)
    .then((detail) => {
      clearTimeout(timer);
      if (!signal.aborted) publish(detail);
    });
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}

export function useDetectionSummary(
  template: string | null,
  eventId: string,
  seq: number | undefined,
): DetailState {
  const url = detectionsUrl(template, eventId);
  const [state, setState] = useState<{
    url: string | null;
    seq: number | undefined;
    detail: DetailState;
  }>({
    url,
    seq,
    detail: url === null ? UNAVAILABLE : LOADING,
  });

  useEffect(() => {
    if (url === null) {
      setState({ url, seq, detail: UNAVAILABLE });
      return undefined;
    }
    setState({ url, seq, detail: LOADING });
    return requestDetectionSummary(url, eventId, (detail) => {
      setState({ url, seq, detail });
    });
  }, [url, eventId, seq]);

  // Never show the previous event or version while a new summary loads.
  return state.url === url && state.seq === seq
    ? state.detail
    : url === null
      ? UNAVAILABLE
      : LOADING;
}
