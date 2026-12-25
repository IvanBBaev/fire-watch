/**
 * The event page — the "10-second panel" (07-product-ux P7) behind a stable permalink.
 * Merged ids resolve to their survivor and the URL is replaced with the canonical path
 * (ADR-002 I1). Every timestamp is satellite observation time, formatted Europe/Sofia.
 */

import { useEffect, useState } from 'preact/hooks';
import { useLocation, useRoute } from 'preact-iso';

import { resolveEvent } from '../../core/store/index.js';
import { FreshnessChip, pickBanner } from '../status/index.js';
import { EventDetails, EventIdentity } from '../event/event-details.js';
import { detectionsUrl, useDetectionSummary } from '../event/use-detection-summary.js';
import { eventPageState, eventPath, redirectTargetFor } from '../logic/event-resolution.js';
import { lifecycleLine } from '../logic/lifecycle-line.js';
import { placeName } from '../logic/place.js';
import { applyMetaTags } from '../share/document-meta.js';
import { shareMetaFor } from '../share/share-meta.js';
import { useApp } from '../context.js';
import { useNow } from '../use-now.js';
import { useStoreState } from '../use-store.js';
import { useTool } from '../use-tool.js';

export function EventPage() {
  const { store, serverNow, messages, locale, config } = useApp();
  const download = useTool('export', () => import('../export/download-menu.js'));
  const state = useStoreState(store);
  const nowMs = useNow(serverNow);
  const { route } = useLocation();
  const { params } = useRoute();
  const requestedId = params['id'] ?? '';

  const resolved = resolveEvent(state, requestedId);
  const event = resolved === null ? null : resolved.event;

  // Merged tombstone (or any stale id): replace the URL with the survivor's canonical
  // path, preserving the #map= camera hash — never push, so Back keeps working.
  const redirectTarget = redirectTargetFor(requestedId, event?.id ?? null);
  useEffect(() => {
    if (redirectTarget !== null) {
      route(redirectTarget + window.location.hash, true);
    }
  }, [redirectTarget, route]);

  // OG/Twitter meta for the canonical permalink while the page is mounted (F-9: a
  // JavaScript-running crawler and the share sheet read these; link-preview scrapers need
  // the edge injection, which reuses `shareMetaFor`). Keyed on the content, so a poll that
  // changes nothing the tags say does not touch the document.
  const metaTags =
    event == null
      ? null
      : shareMetaFor({
          event,
          messages,
          locale,
          permalinkUrl: window.location.origin + eventPath(event.id),
        });
  const metaKey = metaTags === null ? '' : JSON.stringify(metaTags);
  useEffect(() => {
    if (metaTags === null) return undefined;
    return applyMetaTags(document, metaTags);
  }, [metaKey]);

  const [sharing, setSharing] = useState(false);
  // Only for a resolved event, keyed on its canonical id: before the snapshot arrives the
  // requested id may be a merged tombstone, which has no detections file of its own.
  const detail = useDetectionSummary(
    event == null ? null : config.detectionsUrlTemplate,
    event?.id ?? requestedId,
    event?.seq,
  );

  if (event == null) {
    // Not found only when a fresh snapshot could have held it (`eventPageState`): a cold
    // open waits for the first snapshot, and a failing or stale feed says "could not load".
    const pageState = eventPageState({
      found: false,
      lastSnapshotAt: state.lastSnapshotAt,
      feedStatus: state.feedStatus,
      bannerUp: pickBanner(state, nowMs) !== null,
    });
    const loading = pageState === 'loading';
    return (
      <article class="page event-page" data-state={pageState} aria-busy={loading}>
        <h1 class="visually-hidden">{messages.nav.homeHeading}</h1>
        {/* A status region, so the switch from "loading" to the answer is announced. */}
        <p class="key-fact" role="status">
          {loading
            ? messages.loading
            : pageState === 'unavailable'
              ? messages.eventUnavailable
              : messages.eventNotFound}
        </p>
        <p>
          <a class="back-link" href="/">
            {messages.backToMap}
          </a>
        </p>
      </article>
    );
  }

  // The card is built at the moment of the click, from server time: its "made at" stamp is
  // the instant the image left the app, and a stale banner up at that instant goes with it.
  const shareCard = (): void => {
    if (sharing) return;
    const madeAtMs = serverNow();
    const banner = pickBanner(state, madeAtMs);
    const permalinkUrl = window.location.origin + eventPath(event.id);
    const card = {
      event,
      messages,
      locale,
      nowMs: madeAtMs,
      staleSinceIso: banner?.kind === 'stale-sources' ? banner.sinceIso : null,
      permalinkUrl,
    };
    const target = {
      baseName: event.id,
      title: messages.eventNearPlace(placeName(event, locale)),
      url: permalinkUrl,
    };
    setSharing(true);
    // The card's layout and rasterizer load on the first click, never with the page (CI-12).
    void import('../share/share-action.js')
      .then(({ shareEventCard }) => shareEventCard(card, target))
      .catch(() => {
        // Nothing to recover: the page itself still carries every fact the card would.
      })
      .finally(() => {
        setSharing(false);
      });
  };

  return (
    <article class="page event-page" data-state="found">
      <p>
        <a class="back-link" href="/">
          {messages.backToMap}
        </a>
      </p>
      <h1>{messages.eventNearPlace(placeName(event, locale))}</h1>
      <p class="tier-line">
        {messages.satelliteDetected} · {messages.tierLabel[event.scoreBucket]}
      </p>
      {event.scoreBucket === 'unverified' && (
        <p class="unverified-note">{messages.unverifiedNote}</p>
      )}
      <FreshnessChip
        lastObservedAt={event.lastObservedAt}
        serverNowMs={nowMs}
        messages={messages}
        locale={locale}
      />
      <p class="lifecycle-line key-fact">
        {event.statement ? (
          <a href={event.statement.sourceUrl} rel="noreferrer">
            {lifecycleLine(event, messages, locale, nowMs)}
          </a>
        ) : (
          lifecycleLine(event, messages, locale, nowMs)
        )}
      </p>
      <div class="event-facts">
        {event.areaHa !== null && <p class="key-fact">{messages.areaBothUnits(event.areaHa)}</p>}
      </div>
      <EventIdentity eventId={event.id} />
      <EventDetails event={event} nowMs={nowMs} detail={detail} />
      <div class="safety-block">
        <p class="safety-line key-fact">{messages.safetyNoTravel}</p>
        <p class="emergency-line key-fact">{messages.emergencyLine}</p>
      </div>
      <p class="share-actions">
        <button
          type="button"
          class="button-secondary share-card-button"
          onClick={shareCard}
          disabled={sharing}
          aria-busy={sharing}
        >
          {messages.shareCard.share}
        </button>
      </p>
      {download && (
        <download.DownloadMenu
          label={messages.dataExport.downloadDetections}
          request={() => ({
            kind: 'detections',
            event,
            url: detectionsUrl(config.detectionsUrlTemplate, event.id),
          })}
        />
      )}
      {/* The short disclaimer layer at the moment of reliance (07 §5.6.3, 09 §3.4), linked to
          the full layer on the privacy page (TASKS I5). */}
      <footer class="panel-footer">
        <p>{messages.panelFooterDisclaimer}</p>
        <a class="disclaimer-link" href="/privacy#disclaimer">
          {messages.disclaimer.linkLabel}
        </a>
      </footer>
    </article>
  );
}
