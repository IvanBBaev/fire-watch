/** Read at most maxBytes of decoded HTTP body. Only diagnostics may use a partial body. */
export async function readBoundedText(
  response: Response,
  maxBytes: number,
  mode: 'complete' | 'excerpt' = 'complete',
): Promise<string | null> {
  const reader: ReadableStreamDefaultReader<Uint8Array> | undefined = response.body?.getReader();
  if (!reader) return '';
  try {
    const bytes = new Uint8Array(maxBytes);
    let length = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new TextDecoder().decode(bytes.subarray(0, length));
      const remaining = maxBytes - length;
      if (value.byteLength > remaining) {
        if (mode === 'excerpt') bytes.set(value.subarray(0, remaining), length);
        await reader.cancel().catch(() => undefined);
        return mode === 'excerpt' ? new TextDecoder().decode(bytes, { stream: true }) : null;
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
}
