import type { PgAlertStateQueryable } from './pg-alert-state-store.js';

/**
 * A checked-out client. The alert-state slice is the widest one used on it (generic rows
 * plus `rowCount`), and it is also what the event-status store needs, so one interface
 * covers every statement issued inside a transaction.
 */
export interface PgClusteringClient extends PgAlertStateQueryable {
  release(): void;
}

export type Row = Record<string, unknown>;
