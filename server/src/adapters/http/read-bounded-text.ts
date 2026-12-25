/** Read at most maxBytes of decoded HTTP body. Only diagnostics may use a partial body. */
export async function readBoundedText(
  response: Response,
  maxBytes: number,
  mode: 'complete' | 'excerpt' = 'complete',
): Promise<string | null> {
  const body = await readBody(response, maxBytes);
  if (!body.truncated) return new TextDecoder().decode(body.bytes);
  // `stream: true` drops a character the limit cut in half instead of replacing it.
  return mode === 'excerpt' ? new TextDecoder().decode(body.bytes, { stream: true }) : null;
}

/** Read a complete binary body, or null as soon as it exceeds maxBytes. */
export async function readBoundedBytes(
  response: Response,
  maxBytes: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const body = await readBody(response, maxBytes);
  return body.truncated ? null : body.bytes;
}

async function readBody(
  response: Response,
  maxBytes: number,
): Promise<{ readonly bytes: Uint8Array<ArrayBuffer>; readonly truncated: boolean }> {
  const reader: ReadableStreamDefaultReader<Uint8Array> | undefined = response.body?.getReader();
  if (!reader) return { bytes: new Uint8Array(0), truncated: false };
  // Chunks are collected rather than copied into a maxBytes buffer: some limits are tens of
  // megabytes while the usual body is a few kilobytes.
  const chunks: Uint8Array[] = [];
  let length = 0;
  let truncated = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const remaining = maxBytes - length;
      truncated = value.byteLength > remaining;
      const kept = truncated ? value.subarray(0, remaining) : value;
      chunks.push(kept);
      length += kept.byteLength;
      if (truncated) {
        await reader.cancel().catch(() => undefined);
        break;
      }
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes, truncated };
}
