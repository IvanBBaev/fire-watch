-- Migration 063 — staff audit addresses expire, and who admitted a member is recorded
-- (R5-SEC-4, R5-SEC-5; review 28 E-4, E-5; decided 2026-12-24).
--
-- `redact_staff_audit_ips` nulls the address of old audit rows and keeps the rows: who did
-- what stays evidence for 24 months (026), where from stops being needed much sooner. It is
-- SECURITY DEFINER because the runtime role has no UPDATE on the trail; it can only ever set
-- `ip` to NULL, and it refuses a cutoff less than 30 days old so that no caller can blank an
-- address an open investigation needs. The guards are otherwise 014's.
--
-- `admitted_at` / `admitted_by` are the facts the two-person rule compares: a member let in
-- by the creator of a broadcast, or let in this week, is not an independent approver.
-- Re-admission after off-boarding moves both. `admitted_by` is the member itself for the
-- host bootstrap; NULL means unknown, which the rule refuses. Existing members are filled
-- from their creation; an earlier re-admission cannot be told apart in the trail.

-- migrate:up

ALTER TABLE staff_members
  ADD COLUMN admitted_at timestamptz,
  ADD COLUMN admitted_by uuid REFERENCES staff_members (id);

UPDATE staff_members SET admitted_at = created_at;

-- Creation is the first staff.manage row about a member and the only one with no "before".
UPDATE staff_members m
SET admitted_by = a.actor_id
FROM (
  SELECT DISTINCT ON (entity_id) entity_id, actor_id, before_hash
  FROM staff_audit_log
  WHERE action = 'staff.manage' AND entity_kind = 'staff_member'
  ORDER BY entity_id, id
) a
WHERE a.entity_id = m.id::text AND a.before_hash IS NULL;

ALTER TABLE staff_members ALTER COLUMN admitted_at SET NOT NULL;

-- The daily redaction reads only rows that still hold an address.
CREATE INDEX staff_audit_log_with_ip_by_at ON staff_audit_log (at) WHERE ip IS NOT NULL;

CREATE FUNCTION redact_staff_audit_ips(cutoff timestamptz, max_rows integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  redacted integer;
BEGIN
  IF cutoff IS NULL OR cutoff > now() - interval '30 days' THEN
    RAISE EXCEPTION 'staff audit address redaction needs a cutoff at least 30 days old'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF max_rows IS NULL OR max_rows < 1 THEN
    RAISE EXCEPTION 'max_rows must be positive' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  UPDATE public.staff_audit_log
  SET ip = NULL
  WHERE id IN (
    SELECT id FROM public.staff_audit_log
    WHERE at < cutoff AND ip IS NOT NULL
    ORDER BY at
    LIMIT max_rows
  );
  GET DIAGNOSTICS redacted = ROW_COUNT;
  RETURN redacted;
END
$$;

REVOKE ALL ON FUNCTION redact_staff_audit_ips(timestamptz, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION redact_staff_audit_ips(timestamptz, integer) TO fire_watch_app;

-- migrate:down

DROP FUNCTION IF EXISTS redact_staff_audit_ips(timestamptz, integer);
DROP INDEX IF EXISTS staff_audit_log_with_ip_by_at;
ALTER TABLE staff_members DROP COLUMN admitted_by, DROP COLUMN admitted_at;
