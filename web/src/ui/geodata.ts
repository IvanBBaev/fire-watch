/** Keep on-demand search assets retryable even if headers or JSON never arrive. */
export async function readGeodata(url: string, fetchImpl: typeof fetch): Promise<unknown> {
  const controller = new AbortController();
  const read = async (): Promise<unknown> => {
    const response = await fetchImpl(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Geodata request timed out'));
    }, 15_000);
  });
  // Only the winner can reach the index builder, even if a late body ignores abort.
  try {
    return await Promise.race([read(), deadline]);
  } finally {
    clearTimeout(timer);
  }
}
