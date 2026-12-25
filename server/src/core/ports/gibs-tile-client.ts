/** One NASA GIBS tile (R5-SEC-8). Failures are values: a missing tile is ordinary. */

export interface GibsTileRequest {
  readonly layer: string;
  readonly matrixSet: string;
  readonly zoom: number;
  /** `YYYY-MM-DD`, UTC. */
  readonly day: string;
  readonly x: number;
  readonly y: number;
}

export type GibsTileFetch =
  | { readonly body: Uint8Array; readonly error: null }
  | { readonly body: null; readonly error: string };

export interface GibsTileClient {
  fetchTile(request: GibsTileRequest): Promise<GibsTileFetch>;
}
