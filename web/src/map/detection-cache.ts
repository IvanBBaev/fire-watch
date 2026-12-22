import type { Detection, FireEvent } from '../core/types.js';

type Version = Pick<FireEvent, 'id' | 'seq'>;

/** The detections route uses the event's own sequence for its ETag. */
export function createDetectionCache(
  limit: number,
  fetchRows: (id: string) => Promise<readonly Detection[]>,
) {
  const copies = new Map<string, { seq: number; rows: readonly Detection[] }>();
  const pending = new Map<string, Version>();

  function get({ id, seq }: Version): readonly Detection[] | undefined {
    const copy = copies.get(id);
    return copy?.seq === seq ? copy.rows : undefined;
  }

  async function request(version: Version): Promise<void> {
    const { id, seq } = version;
    pending.set(id, version);
    try {
      const rows = await fetchRows(id);
      if (pending.get(id) !== version) return;
      // Refreshing an event moves it to the end of the eviction order.
      copies.delete(id);
      copies.set(id, { seq, rows });
      if (copies.size > limit) {
        const oldest = copies.keys().next();
        if (!oldest.done) copies.delete(oldest.value);
      }
    } catch {
      // A transport failure leaves this version eligible on the next settled frame.
    } finally {
      if (pending.get(id) === version) pending.delete(id);
    }
  }

  return {
    get,
    load({ id, seq }: Version): Promise<void> | null {
      // An empty array is a cached answer for this version, including a missing fixture.
      if (copies.get(id)?.seq === seq || pending.get(id)?.seq === seq) return null;
      return request({ id, seq });
    },
  };
}
