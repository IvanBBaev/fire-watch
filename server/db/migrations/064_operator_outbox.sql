-- Migration 064 — the operator outbox (TASKS J1; founder decision GP-20, 2026-10-30).
--
-- Holds messages to the operator, never to a user. `alert_outbox` cannot: it requires a
-- watch zone and a fire event, and its rows count against the user send budgets. The only
-- kind today is the delivery canary, a synthetic message the monitors loop writes and the
-- dispatch loop sends (`core/ports/operator-outbox.ts`).
--
--   * There is no claimed state. Claiming a row moves `next_attempt_at` forward by its
--     backoff, so a dispatcher that dies mid-send leaves a row that is simply due later.
--   * A row is never closed as failed: an undelivered canary must keep ageing until it
--     pages. The writer deletes old rows, so the table stays at about a week of canaries.
--
-- Not personal: no account, zone, address or chat id. Backup class `main`.

-- migrate:up

CREATE TABLE operator_outbox (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind            text NOT NULL CHECK (kind IN ('canary')),
  created_at      timestamptz NOT NULL,
  attempts        integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL,
  provider_ack_at timestamptz,
  last_error      text CHECK (char_length(last_error) <= 500)
);

CREATE INDEX operator_outbox_due ON operator_outbox (next_attempt_at)
  WHERE provider_ack_at IS NULL;

INSERT INTO table_backup_class (table_name, class, note) VALUES
  ('operator_outbox', 'main', 'messages to the operator (delivery canary); no personal data');

GRANT SELECT, INSERT, UPDATE, DELETE ON operator_outbox TO fire_watch_app;

-- migrate:down

DELETE FROM table_backup_class WHERE table_name = 'operator_outbox';
DROP TABLE IF EXISTS operator_outbox;
