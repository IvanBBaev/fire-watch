/** Decoders for the staff tables' rows, used by `pg-staff-store.ts`. */

import type {
  StaffMember,
  StoredTotpAlgorithm,
  StoredTotpFactor,
  StoredWebAuthnAlgorithm,
  StoredWebAuthnCredential,
} from '../../core/ports/staff-stores.js';
import { isStaffRole, type StaffRole } from '../../core/staff/staff-policy.js';
import { boolean, epochMs, field, number, seqFrom, string } from './pg-rows.js';

export function decodeMember(row: Record<string, unknown>): StaffMember {
  const rawRoles = field(row, 'roles');
  if (!Array.isArray(rawRoles)) throw new Error('roles is not an array');
  const roles: StaffRole[] = [];
  for (const role of rawRoles) {
    // 026's CHECK holds the set; an unknown role is a newer migration than this build,
    // and granting nothing for it is the safe reading.
    if (isStaffRole(role)) roles.push(role);
  }
  const disabled = field(row, 'disabled');
  if (typeof disabled !== 'boolean') throw new Error('disabled is not a boolean');
  const admittedBy = field(row, 'admitted_by');
  return {
    staffId: string(field(row, 'id'), 'id'),
    email: string(field(row, 'email'), 'email'),
    displayName: string(field(row, 'display_name'), 'display_name'),
    roles,
    disabled,
    admittedAt: epochMs(field(row, 'admitted_at'), 'admitted_at'),
    admittedBy: admittedBy === null ? null : string(admittedBy, 'admitted_by'),
  };
}

const ALGORITHMS: readonly StoredTotpAlgorithm[] = ['sha1', 'sha256', 'sha512'];

export function decodeTotp(row: Record<string, unknown>): StoredTotpFactor {
  const ciphertext = field(row, 'secret_ciphertext');
  if (!(ciphertext instanceof Uint8Array)) throw new Error('secret_ciphertext is not bytes');
  const algorithm = string(field(row, 'algorithm'), 'algorithm');
  if (!(ALGORITHMS as readonly string[]).includes(algorithm)) {
    throw new Error('algorithm holds a value outside the TOTP set');
  }
  const step = field(row, 'last_used_step');
  return {
    sealed: {
      ciphertext: new Uint8Array(ciphertext),
      keyId: string(field(row, 'secret_key_id'), 'secret_key_id'),
    },
    algorithm: algorithm as StoredTotpAlgorithm,
    lastUsedStep: step === null ? null : seqFrom(step, 'last_used_step'),
  };
}

const WEBAUTHN_ALGORITHMS: readonly StoredWebAuthnAlgorithm[] = [-7, -8, -257];

export function bytes(value: unknown, name: string): Uint8Array {
  if (!(value instanceof Uint8Array)) throw new Error(`${name} is not bytes`);
  return new Uint8Array(value);
}

export function decodeWebAuthn(row: Record<string, unknown>): StoredWebAuthnCredential {
  const algorithm = number(field(row, 'algorithm'), 'algorithm');
  if (!(WEBAUTHN_ALGORITHMS as readonly number[]).includes(algorithm)) {
    throw new Error('algorithm holds a value outside the WebAuthn set');
  }
  const lastUsedAt = field(row, 'last_used_at');
  return {
    credentialId: bytes(field(row, 'credential_id'), 'credential_id'),
    staffId: string(field(row, 'staff_id'), 'staff_id'),
    publicKeyCose: bytes(field(row, 'public_key_cose'), 'public_key_cose'),
    algorithm: algorithm as StoredWebAuthnAlgorithm,
    signCount: seqFrom(field(row, 'sign_count'), 'sign_count'),
    backupEligible: boolean(field(row, 'backup_eligible'), 'backup_eligible'),
    label: string(field(row, 'label'), 'label'),
    enrolledAt: epochMs(field(row, 'enrolled_at'), 'enrolled_at'),
    lastUsedAt: lastUsedAt === null ? null : epochMs(lastUsedAt, 'last_used_at'),
  };
}
