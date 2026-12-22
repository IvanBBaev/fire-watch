const channelId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/** Only trust the two acknowledgements from channel-opt-in-route. Keep the
 * subscription id and expiry out of the view model. */
export function channelResponse(
  response: Response,
  data: object,
): 'confirmed' | 'pending' | 'failed' {
  if (
    response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !==
      'application/json' ||
    'code' in data ||
    !('channel_id' in data) ||
    typeof data.channel_id !== 'string' ||
    !channelId.test(data.channel_id) ||
    !('status' in data)
  )
    return 'failed';
  if (response.status === 200 && data.status === 'confirmed') return 'confirmed';
  if (
    response.status !== 202 ||
    data.status !== 'pending' ||
    !('expires_at' in data) ||
    typeof data.expires_at !== 'string'
  )
    return 'failed';
  // Match isoFromEpochMs, without relying on the reader's clock.
  const instant = Date.parse(data.expires_at);
  return Number.isFinite(instant) &&
    new Date(instant).toISOString().replace(/\.000Z$/u, 'Z') === data.expires_at
    ? 'pending'
    : 'failed';
}
