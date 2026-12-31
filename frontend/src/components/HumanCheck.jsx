import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { api } from '../lib/api'
import { pendingHuman, watchHuman } from '../lib/human'
import { Dialog, Dots, ErrorNote } from './ui'

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let loading
const turnstile = () => (loading ??= new Promise((resolve, reject) => {
  const script = Object.assign(document.createElement('script'), { src: SCRIPT, async: true })
  script.onload = () => resolve(window.turnstile)
  script.onerror = () => { loading = undefined; script.remove(); reject(new Error('The check couldn’t load. An ad blocker or your connection may be stopping it.')) }
  document.head.append(script)
}))

function Check({ siteKey, done, cancel }) {
  const holder = useRef(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let widget
    let gone = false
    turnstile().then((cloudflare) => {
      if (gone) return
      setReady(true)
      widget = cloudflare.render(holder.current, {
        sitekey: siteKey, theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', size: 'flexible',
        callback: (token) => api('/me/human', { method: 'POST', body: { token } }).then(done, (e) => { if (!gone) setError(e) }),
        'error-callback': () => { setError(new Error('The check didn’t work.')); return true },
      })
    }, (e) => { if (!gone) setError(e) })
    return () => { gone = true; if (widget) window.turnstile.remove(widget) }
  }, [siteKey, attempt, done])

  return (
    <Dialog title="One quick check" onClose={cancel}>
      <p className="muted">This makes sure you’re a person. Pulse runs on free AI, and bots could use it all up before you get your turn.</p>
      <div ref={holder} key={attempt} style={{ minHeight: '4.1rem' }}>{!ready && !error && <Dots label="Loading the check" />}</div>
      <ErrorNote error={error?.message} retry={() => { setError(null); setReady(false); setAttempt((n) => n + 1) }} />
      <button className="link small" style={{ justifySelf: 'start' }} onClick={cancel}>Not now</button>
    </Dialog>
  )
}

/** Sits in every signed-in page and appears only when the server asks for it. */
export default function HumanCheck() {
  const open = useSyncExternalStore(watchHuman, pendingHuman, () => null)
  return open && <Check siteKey={open.siteKey} done={open.done} cancel={open.cancel} />
}
