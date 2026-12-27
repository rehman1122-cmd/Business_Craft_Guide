let cachedToken = null
let tokenExpiresAt = 0

export function isZoomConfigured() {
  return Boolean(
    process.env.ZOOM_ACCOUNT_ID &&
    process.env.ZOOM_CLIENT_ID &&
    process.env.ZOOM_CLIENT_SECRET &&
    process.env.ZOOM_HOST_USER_ID
  )
}

async function getZoomToken() {
  if (!isZoomConfigured()) throw new Error('Zoom Server-to-Server OAuth is not configured')
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken

  const credentials = Buffer.from(`${process.env.ZOOM_CLIENT_ID}:${process.env.ZOOM_CLIENT_SECRET}`).toString('base64')
  const tokenUrl = new URL('https://zoom.us/oauth/token')
  tokenUrl.searchParams.set('grant_type', 'account_credentials')
  tokenUrl.searchParams.set('account_id', process.env.ZOOM_ACCOUNT_ID)
  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: { Authorization: `Basic ${credentials}` },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok || !result.access_token) throw new Error(`Zoom token request failed (${response.status})`)
  cachedToken = result.access_token
  tokenExpiresAt = Date.now() + Number(result.expires_in || 3600) * 1000
  return cachedToken
}

export async function createZoomMeeting(booking) {
  const token = await getZoomToken()
  const response = await fetch(
    `https://api.zoom.us/v2/users/${encodeURIComponent(process.env.ZOOM_HOST_USER_ID)}/meetings`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: 'Business Craft Guide mentor consultation',
        type: 2,
        start_time: booking.scheduledStartUtc.toISOString(),
        duration: booking.durationMins,
        timezone: 'UTC',
        settings: { waiting_room: true, join_before_host: false, meeting_authentication: true },
      }),
    }
  )
  const result = await response.json().catch(() => ({}))
  if (!response.ok || !result.id || !result.join_url)
    throw new Error(`Zoom meeting creation failed (${response.status})`)
  return {
    meetingId: String(result.id),
    joinUrl: result.join_url,
    hostStartUrl: result.start_url || '',
    passcode: result.password || '',
  }
}
