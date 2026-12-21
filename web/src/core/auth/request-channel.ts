export type ChannelRequestResult =
  'pending' | 'confirmed' | 'invalid' | 'signed-out' | 'limited' | 'disabled' | 'failed';

export async function requestChannel(
  address: string,
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<ChannelRequestResult> {
  const email = address.trim();
  if (!email || email.length > 320 || /\s/u.test(email)) return 'invalid';
  try {
    const response = await request('/api/v1/channels/email', {
      method: 'POST',
      credentials: 'same-origin',
      mode: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'strict-origin',
      signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (response.status === 401) return 'signed-out';
    if (response.status === 429) return 'limited';
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object') return 'failed';
    if ('code' in data) {
      if (response.status === 503 && data.code === 'channel_unavailable') return 'disabled';
      if (response.status === 400 && data.code === 'invalid_email') return 'invalid';
      return 'failed';
    }
    if (
      !('status' in data) ||
      !('channel_id' in data) ||
      typeof data.channel_id !== 'string' ||
      !data.channel_id
    )
      return 'failed';
    if (response.status === 200 && data.status === 'confirmed') return 'confirmed';
    if (response.status === 202 && data.status === 'pending') return 'pending';
    return 'failed';
  } catch {
    return 'failed';
  }
}
