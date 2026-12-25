import { useEffect, useState } from 'preact/hooks';

import {
  readExplanation,
  zoneChoices,
  ZoneSessionExpired,
  type AlertExplanation,
  type ZoneChoice,
} from '../../../core/alert-explanation.js';
import { ALERT_DECISION_COPY } from '../../../core/i18n/alert-decision-copy.js';
import { formatDateTimeSofia } from '../../../core/i18n/format.js';
import { servesFixtures } from '../../../core/config.js';
import { useApp } from '../../context.js';
import type { EventSectionProps } from './registry.js';
import { authClient, authSession, noteSession } from '../../auth.js';
import { readStorage } from '../../storage.js';

function useDecisionCopy() {
  return ALERT_DECISION_COPY[useApp().locale];
}

function useLookup<T>(load: (signal: AbortSignal) => Promise<T>) {
  const copy = useDecisionCopy();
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
        {copy.loadFailed}{' '}
        <button
          class="button-secondary"
          type="button"
          onClick={() => {
            setFailed(false);
            retry(attempt + 1);
          }}
        >
          {copy.retry}
        </button>
      </p>
    ) : (
      <p role="status">{copy.checking}</p>
    ),
  };
}

function Decision({ eventId, zoneId }: { eventId: string; zoneId: string }) {
  const { locale } = useApp();
  const copy = useDecisionCopy();
  const { result, status } = useLookup<AlertExplanation>((signal) =>
    readExplanation(zoneId, eventId, signal),
  );
  if (!result) return status;
  return (
    <div role="status">
      <p>{copy.codes[result.code]}</p>
      {result.code !== 'not_evaluated' && (
        <>
          <p>
            {result.pass === 'zone_creation' ? copy.passZoneCreation : copy.passEvaluation} ·{' '}
            <time dateTime={result.decidedAt}>{formatDateTimeSofia(result.decidedAt, locale)}</time>{' '}
            {copy.sofiaTime} · {result.ruleVersion}
          </p>
          {result.code.startsWith('sent_') && <p>{copy.notDelivery}</p>}
        </>
      )}
    </div>
  );
}

function ZonePicker({ eventId }: { eventId: string }) {
  const copy = useDecisionCopy();
  const { result, status } = useLookup<ZoneChoice[]>(zoneChoices);
  const [zoneId, choose] = useState('');
  if (!result) return status;
  if (result.length === 0) return <p role="status">{copy.noZones}</p>;
  return (
    <>
      <label>
        {copy.zoneLabel}{' '}
        <select
          class="filter-select"
          value={zoneId}
          onChange={(event) => choose(event.currentTarget.value)}
        >
          <option value="">{copy.zonePlaceholder}</option>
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
  const copy = useDecisionCopy();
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
      class="filter-advanced event-section alert-decision"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{copy.title}</summary>
      {open && <ZonePicker eventId={eventId} />}
    </details>
  );
}

export default function AlertDecisionSection({ event }: EventSectionProps) {
  const { config } = useApp();
  return servesFixtures(config) ? null : <AlertDecisionPanel key={event.id} eventId={event.id} />;
}
