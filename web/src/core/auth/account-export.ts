/** The session cookie selects the account. Never put an identifier in the URL or
 * mirror the document into application state, the offline cache or browser storage. */
export async function fetchAccountExport(signal: AbortSignal, request: typeof fetch = fetch) {
  signal.throwIfAborted();
  const response = await request('/api/v1/account/export', {
    credentials: 'same-origin',
    mode: 'same-origin',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    cache: 'no-store',
    headers: { accept: 'application/json' },
    signal,
  });
  signal.throwIfAborted();
  if (response.status === 401) return 'signed-out';
  if (response.status === 404) return 'unavailable';
  if (response.status === 429) return 'rate-limited';
  // Reject a fallback page, partial response or unexpected attachment. The date
  // and name are the server's UTC export convention, never an account field.
  const fileName =
    /^attachment; filename="(fire-watch-account-export-\d{4}-\d{2}-\d{2}\.json)"$/u.exec(
      response.headers.get('content-disposition') ?? '',
    )?.[1];
  if (
    response.status !== 200 ||
    !fileName ||
    response.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json'
  ) {
    throw new Error('Unexpected account export response');
  }
  const blob = await response.blob();
  signal.throwIfAborted();
  if (!blob.size) throw new Error('Empty account export');
  return { fileName, blob };
}
