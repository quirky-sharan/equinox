import { CircleAlert, Menu, Moon, Sun } from 'lucide-react'
import { Suspense, lazy, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { recall, remember } from '../lib/store'

// Loaded on first tap, so the public pages stay light.
const loadMenu = () => import('./SiteMenu')
const SiteMenu = lazy(loadMenu)
const noChange = () => () => {}

export const Dots = ({ label = 'Loading' }) => <span className="dots" role="status" aria-label={label}><i /><i /><i /></span>

/** The outline of a page while its content is on the way, so the screen is never empty. */
const Outline = () => (
  <div className="page outline" aria-hidden>
    <i className="bone title" /><i className="bone line" />
    <i className="bone block" />
    <div className="tiles"><i className="bone" /><i className="bone" /><i className="bone" /></div>
  </div>
)
export const Loading = ({ full }) => (full
  ? <div role="status" aria-label="Loading"><Outline /></div>
  : <div className="loading"><Dots /></div>)

/**
 * The whole app in outline. Also written into app.html at build time, so it is on screen before any JavaScript has
 * arrived. theme.js marks <html data-place="app"> inside the app; elsewhere (sign-in) the side bar stays out.
 */
export const BootShell = () => (
  <div className="shell boot" role="status" aria-label="Loading Pulse">
    <aside className="side" aria-hidden><LogoMark /><div className="stack" style={{ '--gap': '.75rem' }}>{[1, 2, 3, 4, 5, 6].map((n) => <i key={n} className="bone nav" />)}</div></aside>
    <header className="top-bar" aria-hidden><LogoMark /></header>
    <Outline />
  </div>
)

/**
 * Every failure offers a way out: "Try again" when the caller can safely repeat the action,
 * otherwise "Refresh page" when the problem was the connection or our server rather than what was typed.
 */
export function ErrorNote({ error, retry }) {
  const message = typeof error === 'string' ? error : error?.message
  if (!message) return null
  const status = typeof error === 'object' ? error.status : undefined
  const refresh = !retry && status !== undefined && (status === 0 || status >= 500)
  return (
    <div className="note bad" role="alert">
      <CircleAlert size={19} aria-hidden />
      <span>
        {message}{' '}
        {retry && <button type="button" onClick={() => retry()}>Try again</button>}
        {refresh && <button type="button" onClick={() => location.reload()}>Refresh page</button>}
      </span>
    </div>
  )
}

const Mark = () => (
  <svg viewBox="0 0 32 32" aria-hidden>
    <rect width="32" height="32" rx="10" fill="var(--ink)" />
    <path d="M6 17.5c3.2 0 3.6-7 6.4-7s3.4 11 6.4 11 3-4 7.2-4" fill="none" stroke="var(--bg)" strokeWidth="3" strokeLinecap="round" />
  </svg>
)
const LogoMark = () => <span className="logo"><Mark /> Pulse</span>
export const Logo = ({ to = '/' }) => <Link className="logo" to={to} aria-label="Pulse, home"><Mark /> Pulse</Link>

/** Follows <html data-theme>, which theme.js sets before the first paint. */
const watchTheme = (change) => {
  const watcher = new MutationObserver(change)
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => watcher.disconnect()
}

export function ThemeButton() {
  // Pre-rendered pages are drawn in the light theme; the browser switches the icon right after it takes over.
  const theme = useSyncExternalStore(watchTheme, () => document.documentElement.dataset.theme, () => 'light')
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button className="icon-btn" aria-label={`Switch to ${next} theme`} onClick={() => {
      document.documentElement.dataset.theme = next
      remember('theme', next)
    }}>{theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}</button>
  )
}

/** Native <dialog>: focus trapping, Escape and screen-reader behaviour come with it. */
export function Dialog({ title, onClose, children, closable = true }) {
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog ref={ref} className="dialog" aria-label={title} onCancel={(e) => { e.preventDefault(); if (closable) onClose() }}>
      <div><h2 className="h2">{title}</h2>{children}</div>
    </dialog>
  )
}

export function Confirm({ title, children, action, busy, error, onConfirm, onClose }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="muted">{children}</div>
      <ErrorNote error={error} />
      <div className="row">
        <button className="btn danger" disabled={busy} onClick={onConfirm}>{busy ? 'One moment…' : action}</button>
        <button className="btn quiet" onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  )
}

export function SiteHeader({ children }) {
  const [open, setOpen] = useState(false)
  const [used, setUsed] = useState(false) // stays mounted after the first tap, so it can slide away again
  const close = useCallback(() => setOpen(false), [])
  const known = useSyncExternalStore(noChange, () => recall('signedIn'), () => null)
  return (
    <header className="site-head">
      <a className="skip" href="#main">Skip to content</a>
      <div className="wrap">
        <Logo />
        <nav aria-label="Main">
          {children}<ThemeButton />
          <button className="icon-btn menu-btn" aria-label="Menu" aria-expanded={open} onPointerDown={loadMenu} onClick={() => { setUsed(true); setOpen(true) }}><Menu size={22} /></button>
        </nav>
      </div>
      {used && <Suspense><SiteMenu open={open} onClose={close} known={known} /></Suspense>}
    </header>
  )
}

export const HOME_TITLE = 'Pulse: free AI symptom checker. Talk through how you feel'

// eslint-disable-next-line react-refresh/only-export-components
export function usePageTitle(title) {
  useEffect(() => { document.title = title ? `${title} · Pulse` : HOME_TITLE }, [title])
}
