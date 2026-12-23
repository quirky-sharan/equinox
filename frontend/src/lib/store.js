/** Small, failure-proof wrappers: private windows can refuse storage. */
export function recall(key) {
  try { return localStorage.getItem(`pulse.${key}`) } catch { return null }
}
export function remember(key, value) {
  try {
    if (value === null) localStorage.removeItem(`pulse.${key}`)
    else localStorage.setItem(`pulse.${key}`, value)
  } catch { /* fine without it */ }
}

/** The first thing someone typed on the home page. Kept only in this tab, and only until it is used. */
export const draft = {
  save(text) { try { sessionStorage.setItem('pulse.draft', text) } catch { /* fine without it */ } },
  take() {
    try {
      const text = sessionStorage.getItem('pulse.draft')
      sessionStorage.removeItem('pulse.draft')
      return text || ''
    } catch { return '' }
  },
}

/** Only ever return to a page on this site. */
export const safeNext = (params) => {
  const next = params.get('next') || ''
  return /^\/(?![/\\])/.test(next) ? next : '/app'
}
