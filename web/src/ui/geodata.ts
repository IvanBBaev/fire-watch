/** Bound each geodata read and its parser, whether already bundled or loaded on demand. */
export async function readGeodata<T>(
  url: string,
  fetchImpl: typeof fetch,
  parser: T,
): Promise<[unknown, Awaited<T>]> {
  const controller = new AbortController();
  const read = async (): Promise<unknown> => {
    const response = await fetchImpl(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Geodata request timed out'));
    }, 15_000);
  });
  // Only the winner can reach the index builder, even if a late body ignores abort.
  try {
    return await Promise.race([Promise.all([read(), parser]), deadline]);
  } catch (error) {
    controller.abort();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
