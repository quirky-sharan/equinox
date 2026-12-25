import { useState, useSyncExternalStore } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { chooseCookies, recall } from '../lib/store'

const noChange = () => () => {}

/** Asks once, on public pages. Never in the way of urgent help or a conversation. */
export function CookieNotice() {
  const { pathname } = useLocation()
  const [closed, setClosed] = useState(false)
  // Wait until the page is running in the browser: pre-rendered pages can't know the stored choice.
  const ready = useSyncExternalStore(noChange, () => true, () => false)
  if (!ready || closed || recall('cookies') || /^\/(app|help|cookies|welcome)/.test(pathname)) return null
  const choose = (choice) => { chooseCookies(choice); setClosed(true) }
  return (
    <section className="cookies" aria-label="Cookie choice">
      <p><strong>No ads, no tracking.</strong> May Pulse remember your theme and voice settings on this device? <Link className="link" to="/cookies">Cookie policy</Link></p>
      <div className="row">
        <button className="btn quiet" onClick={() => choose('all')}>Yes, remember</button>
        <button className="btn quiet" onClick={() => choose('essential')}>Essentials only</button>
      </div>
    </section>
  )
}

/** The same choice, on the cookie policy page, changeable at any time. */
export function CookieChoice() {
  const [choice, setChoice] = useState(() => recall('cookies'))
  return (
    <label className="card switch">
      <span className="stack" style={{ '--gap': '.3rem' }}>
        <strong>Remember my preferences</strong>
        <span className="small muted">Keeps your theme and read-aloud setting on this device between visits.</span>
      </span>
      <input type="checkbox" role="switch" checked={choice === 'all'} onChange={(e) => {
        const next = e.target.checked ? 'all' : 'essential'
        chooseCookies(next)
        setChoice(next)
      }} />
    </label>
  )
}
