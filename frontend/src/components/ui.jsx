import { CircleAlert, Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { remember } from '../lib/store'

export const Dots = ({ label = 'Loading' }) => <span className="dots" role="status" aria-label={label}><i /><i /><i /></span>
export const Loading = ({ full }) => <div className={`loading ${full ? 'full' : ''}`}><Dots /></div>

export function ErrorNote({ error, retry }) {
  const message = typeof error === 'string' ? error : error?.message
  if (!message) return null
  return (
    <div className="note bad" role="alert">
      <CircleAlert size={19} aria-hidden />
      <span>{message} {retry && <button type="button" onClick={() => retry()}>Try again</button>}</span>
    </div>
  )
}

export const Logo = ({ to = '/' }) => (
  <Link className="logo" to={to} aria-label="Pulse, home">
    <svg viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="10" fill="var(--ink)" />
      <path d="M6 17.5c3.2 0 3.6-7 6.4-7s3.4 11 6.4 11 3-4 7.2-4" fill="none" stroke="var(--bg)" strokeWidth="3" strokeLinecap="round" />
    </svg>
    Pulse
  </Link>
)

export function ThemeButton() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme)
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button className="icon-btn" aria-label={`Switch to ${next} theme`} onClick={() => {
      document.documentElement.dataset.theme = next
      remember('theme', next)
      setTheme(next)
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
  return (
    <header className="site-head">
      <a className="skip" href="#main">Skip to content</a>
      <div className="wrap"><Logo /><nav aria-label="Main">{children}<ThemeButton /></nav></div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="row between">
          <Logo />
          <nav className="row" style={{ '--gap': '1.4rem' }} aria-label="Footer">
            <Link to="/disclaimer">Medical disclaimer</Link><Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy</Link><Link to="/help">Urgent help</Link>
            <a href="mailto:imsharansoni@gmail.com">Contact</a>
          </nav>
        </div>
        <p className="muted small" style={{ maxWidth: '60rem' }}>
          Pulse gives general health information made with AI. It does not diagnose, treat or replace a doctor. In an
          emergency, call your local emergency number. Health topics from MedlinePlus, National Library of Medicine, which
          does not endorse Pulse.
        </p>
      </div>
    </footer>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePageTitle(title) {
  useEffect(() => { document.title = title ? `${title} · Pulse` : 'Pulse: talk through your symptoms, calmly' }, [title])
}
