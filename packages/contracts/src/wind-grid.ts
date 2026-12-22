export interface WindGrid {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
  readonly resolution_deg: number;
  readonly cols: number;
  readonly rows: number;
  /** Row-major, starting at the north-west corner. */
  readonly order: 'north_to_south_west_to_east';
}

// A decimal spacing can leave a small rounding error at the final row or column.
const ENDPOINT_TOLERANCE_DEG = 1e-9;

/** Both the stored forecast and the public overlay describe cell centres, including the endpoints. */
export function isWindGrid(value: unknown): value is WindGrid {
  if (typeof value !== 'object' || value === null) return false;
  const {
    order,
    west,
    east,
    north,
    south,
    cols,
    rows,
    resolution_deg: spacing,
  } = value as Partial<WindGrid>;
  if (order !== 'north_to_south_west_to_east') return false;
  if (
    typeof cols !== 'number' ||
    !Number.isSafeInteger(cols) ||
    cols < 1 ||
    typeof rows !== 'number' ||
    !Number.isSafeInteger(rows) ||
    rows < 1 ||
    typeof spacing !== 'number' ||
    !Number.isFinite(spacing) ||
    spacing <= 0
  )
    return false;
  if (
    typeof west !== 'number' ||
    typeof east !== 'number' ||
    west < -180 ||
    east > 180 ||
    west > east ||
    typeof south !== 'number' ||
    typeof north !== 'number' ||
    south < -90 ||
    north > 90 ||
    south > north
  )
    return false;
  return (
    Math.abs(east - west - (cols - 1) * spacing) <= ENDPOINT_TOLERANCE_DEG &&
    Math.abs(north - south - (rows - 1) * spacing) <= ENDPOINT_TOLERANCE_DEG
  );
}
