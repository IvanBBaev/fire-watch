import type { ExplanationCode } from '@fire-watch/contracts';
import { useEffect, useState } from 'preact/hooks';

import {
  readExplanation,
  zoneChoices,
  ZoneSessionExpired,
  type AlertExplanation,
  type ZoneChoice,
} from '../../../core/alert-explanation.js';
import { formatDateTimeSofia } from '../../../core/i18n/format.js';
import { servesFixtures } from '../../../core/config.js';
import { useApp } from '../../context.js';
import type { EventSectionProps } from './registry.js';
import { authClient, authSession, noteSession } from '../../auth.js';
import { readStorage } from '../../storage.js';

// English draft for the private checker. A send decision never proves delivery.
const explanationText: Record<ExplanationCode | 'not_evaluated', string> = {
  sent_first_alert: 'The event met the criteria for a first alert in this zone.',
  sent_ladder_step: 'The event crossed a new escalation threshold for this zone.',
  deferred_digest_floor: 'The alert rate limit was reached. This update was deferred to a digest.',
  deferred_suppression_window:
    'Another alert was too recent. This update was deferred to a digest.',
  deferred_stale_trigger:
    'The observation was too old for an immediate alert. It was deferred to a digest.',
  deferred_quiet_hours: 'Quiet hours deferred this alert to a digest.',
  seeded_pre_existing_event:
    'This event was already active when you added the zone. It was included for a digest instead of a new alert.',
  suppressed_quarantined_batch: 'The source data was held for quality checks.',
  suppressed_invalidated: 'The event was invalidated before the alert decision.',
  suppressed_geo_only:
    'Only geostationary satellite observations were available. They did not qualify on their own.',
  suppressed_insufficient_persistence:
    'There were too few repeat observations to trigger an alert.',
  suppressed_below_zone_threshold: 'The event did not reach your zone’s sensitivity threshold.',
  suppressed_cooldown: 'A previous alert for this event was still within the waiting period.',
  suppressed_pre_existing_event: 'This event was already active when you added the zone.',
  suppressed_no_new_ladder_step: 'The event had not crossed another escalation threshold.',
  suppressed_nearer_zone: 'A closer watch zone was selected for this event.',
  not_evaluated:
    'There is no recorded decision for this zone and event. This does not rule out a fire.',
};

function useLookup<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setFailed(true);
    }, 10000);
    void load(controller.signal)
      .then(
        (value) => {
          if (!controller.signal.aborted) setResult(value);
        },
        (error: unknown) => {
          if (controller.signal.aborted) return;
          if (error instanceof ZoneSessionExpired) {
            noteSession('signed-out');
            return;
          }
          setFailed(true);
        },
      )
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);
  return {
    result,
    status: failed ? (
      <p role="status">
        Could not load this information.{' '}
        <button
          class="button-secondary"
          type="button"
          onClick={() => {
            setFailed(false);
            retry(attempt + 1);
          }}
        >
          Try again
        </button>
      </p>
    ) : (
      <p role="status">Checking…</p>
    ),
  };
}

function Decision({ eventId, zoneId }: { eventId: string; zoneId: string }) {
  const { result, status } = useLookup<AlertExplanation>((signal) =>
    readExplanation(zoneId, eventId, signal),
  );
  if (!result) return status;
  return (
    <div role="status">
      <p>{explanationText[result.code]}</p>
      {result.code !== 'not_evaluated' && (
        <>
          <p>
            {result.pass === 'zone_creation' ? 'Zone creation' : 'Alert evaluation'} ·{' '}
            <time dateTime={result.decidedAt}>{formatDateTimeSofia(result.decidedAt, 'en')}</time>{' '}
            (Sofia) · {result.ruleVersion}
          </p>
          {result.code.startsWith('sent_') && (
            <p>This decision does not confirm delivery to your device.</p>
          )}
        </>
      )}
    </div>
  );
}

function ZonePicker({ eventId }: { eventId: string }) {
  const { result, status } = useLookup<ZoneChoice[]>(zoneChoices);
  const [zoneId, choose] = useState('');
  if (!result) return status;
  if (result.length === 0) return <p role="status">You have no active watch zones.</p>;
  return (
    <>
      <label>
        Watch zone{' '}
        <select
          class="filter-select"
          value={zoneId}
          onChange={(event) => choose(event.currentTarget.value)}
        >
          <option value="">Select a zone</option>
          {result.map((zone) => (
            <option key={zone.id} value={zone.id}>
              {zone.name}
            </option>
          ))}
        </select>
      </label>
      {zoneId && <Decision key={zoneId} eventId={eventId} zoneId={zoneId} />}
    </>
  );
}

function AlertDecisionPanel({ eventId }: { eventId: string }) {
  const session = authSession.value;
  const [confirmed, confirm] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (session !== 'unknown' || readStorage('fw:account-hint') === null) return;
    let active = true;
    void authClient()
      ?.session()
      .then((state) => {
        if (active) confirm(state === 'signed-in');
      });
    return () => {
      active = false;
    };
  }, [session]);
  if (session !== 'signed-in' && !(session === 'unknown' && confirmed)) return null;
  return (
    <details
      class="filter-advanced event-section"
      lang="en"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Why did I get an alert or miss one?</summary>
      {open && <ZonePicker eventId={eventId} />}
    </details>
  );
}

export default function AlertDecisionSection({ event }: EventSectionProps) {
  const { config } = useApp();
  return servesFixtures(config) ? null : <AlertDecisionPanel key={event.id} eventId={event.id} />;
}
