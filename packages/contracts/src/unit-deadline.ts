/** Test support shared across workspaces. Scale only the runner's waiting time. */
export function unitDeadline(
  idleMs: number,
  raw: string | undefined = process.env['FIRE_WATCH_UNIT_LOAD_MARGIN'],
): number {
  const margin = raw === undefined || raw === '' ? 1 : Number(raw);
  if (!Number.isFinite(margin) || margin < 1) {
    throw new RangeError('FIRE_WATCH_UNIT_LOAD_MARGIN must be a finite number ≥ 1');
  }
  const deadline = Math.ceil(idleMs * margin);
  // Node turns an overflowing timer into a 1 ms timeout.
  if (!(deadline >= 1 && deadline <= 2_147_483_647)) {
    throw new RangeError('Unit deadline is outside the timer range');
  }
  return deadline;
}
