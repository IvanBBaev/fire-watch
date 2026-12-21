-- R5-DATA-9: FireSat can only confirm an existing cluster until validation.
-- No polling change or rewrite of detections or ingest batches.
-- migrate:up

UPDATE sources SET attach_only = true
WHERE id = 'efa:firesat' AND status = 'reserved';

-- migrate:down

UPDATE sources SET attach_only = false
WHERE id = 'efa:firesat' AND status = 'reserved';
