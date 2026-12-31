export class ApiError extends Error {
  constructor(message, status, code, siteKey) {
    super(message)
    this.status = status
    this.code = code
    this.siteKey = siteKey
  }
}

export const unreachable = () => new ApiError(
  navigator.onLine ? "We couldn't reach Pulse. Please try again." : 'You seem to be offline. Check your connection and try again.', 0)

/** Calls our own API without signing in. Kept apart from Firebase so public pages stay light. */
export async function publicApi(path, { method = 'GET', body, headers = {} } = {}) {
  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { ...headers, 'Content-Type': 'application/json' } : headers,
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(65_000),
    })
  } catch {
    throw unreachable()
  }
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (response.ok) return data
  const detail = data?.detail
  throw new ApiError(detail?.message || (typeof detail === 'string' ? detail : 'Something went wrong. Please try again.'),
    response.status, detail?.code, detail?.site_key)
}
