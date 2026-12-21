-- migrate:up
-- A live code is replaced on reissue. After redemption the deadline alone
-- reserves the ceremony window so a second pending session cannot race it.
ALTER TABLE staff_members
  ADD COLUMN enrollment_hash bytea CHECK (octet_length(enrollment_hash) = 32),
  ADD COLUMN enrollment_until timestamptz,
  ADD CONSTRAINT enrollment_deadline CHECK (enrollment_hash IS NULL OR enrollment_until IS NOT NULL);

-- Pending challenges minted before the code requirement have no authorization.
UPDATE staff_sessions SET challenge = NULL, challenge_key_id = NULL,
  challenge_purpose = NULL, challenge_expires_at = NULL
WHERE second_factor_at IS NULL AND challenge_purpose IN ('webauthn.register', 'totp.enroll');

-- migrate:down
ALTER TABLE staff_members DROP COLUMN enrollment_hash, DROP COLUMN enrollment_until;
