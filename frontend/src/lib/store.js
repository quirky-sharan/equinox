/**
 * What Pulse keeps in the browser. Essentials are always kept. Preferences (theme, reading aloud) are kept
 * between visits only if the person said yes in the cookie notice; otherwise they last until the tab closes.
 * Every access is failure-proof: private windows can refuse storage.
 */
const PREFERENCES = ['theme', 'aloud']
const attempt = (action) => { try { return action() } catch { return null } }

export const recall = (key) => attempt(() => sessionStorage.getItem(`pulse.${key}`) ?? localStorage.getItem(`pulse.${key}`))

export function remember(key, value) {
  attempt(() => {
    const lasting = !PREFERENCES.includes(key) || recall('cookies') === 'all'
    const [store, other] = lasting ? [localStorage, sessionStorage] : [sessionStorage, localStorage]
    other.removeItem(`pulse.${key}`)
    if (value === null) store.removeItem(`pulse.${key}`)
    else store.setItem(`pulse.${key}`, value)
  })
}

/** choice: 'all' or 'essential'. Moves existing preferences to match. */
export function chooseCookies(choice) {
  remember('cookies', choice)
  for (const key of PREFERENCES) remember(key, recall(key))
}

/** The first thing someone typed on the home page. Kept only in this tab, and only until it is used. */
export const draft = {
  save(text) { attempt(() => sessionStorage.setItem('pulse.draft', text)) },
  take() {
    const text = attempt(() => sessionStorage.getItem('pulse.draft'))
    attempt(() => sessionStorage.removeItem('pulse.draft'))
    return text || ''
  },
}

/** Only ever return to a page on this site. */
export const safeNext = (params) => {
  const next = params.get('next') || ''
  return /^\/(?![/\\])/.test(next) ? next : '/app'
}
