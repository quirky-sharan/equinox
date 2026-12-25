import { AnimatePresence, LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import * as m from 'framer-motion/m'
import { CalendarCheck, ChartNoAxesColumn, House, LifeBuoy, LogOut, MapPin, MessageCircle, NotebookText, Pill, Salad, UserRound, X } from 'lucide-react'
import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { OPEN, useAppointments } from '../lib/appointments'
import { useSession } from '../lib/session'
import { Loading, Logo, ThemeButton } from './ui'

const RESULT = {
  confirmed: (a) => `Booked: ${a.clinic_name}, ${a.date_text} at ${a.time_text}.`,
  no_answer: (a) => `${a.clinic_name} didn’t pick up. Nothing is booked.`,
  not_confirmed: (a) => `The call to ${a.clinic_name} ended without a confirmed booking.`,
  failed: (a) => `The call to ${a.clinic_name} didn’t go through.`,
}

/** Tells people how their call went, whichever page they are on. */
function CallNews({ appointments }) {
  const [closed, setClosed] = useState([])
  const { pathname } = useLocation()
  const news = pathname !== '/app/appointments' && appointments?.find((a) => !a.seen && RESULT[a.status] && !closed.includes(a.id))
  return (
    <AnimatePresence>
      {news && (
        <m.div className="call-news" role="status" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }}>
          <CalendarCheck size={20} aria-hidden />
          <p>{RESULT[news.status](news)} <Link className="link" to="/app/appointments">See details</Link></p>
          <button className="icon-btn" aria-label="Dismiss" onClick={() => setClosed([...closed, news.id])}><X size={18} /></button>
        </m.div>
      )}
    </AnimatePresence>
  )
}

export default function AppShell() {
  const { me, signOut } = useSession()
  const { data: appointments } = useAppointments(me.can_use_ai_calls)
  const attention = appointments?.some((a) => OPEN.includes(a.status) || !a.seen)
  const items = [
    ['/app', House, 'Home'], ['/app/check', MessageCircle, 'Check'], ['/app/history', NotebookText, 'History'],
    ['/app/care', MapPin, 'Find care'],
    ...(me.can_use_ai_calls ? [['/app/appointments', CalendarCheck, 'Bookings']] : []),
    ['/app/profile', UserRound, 'Profile'],
  ]
  const links = (list) => list.map(([to, Icon, label]) => (
    <NavLink key={to} to={to} end={to === '/app'}><Icon size={20} aria-hidden /> {label}{label === 'Bookings' && attention && <i className="dot" />}</NavLink>
  ))
  return (
    <LazyMotion features={domAnimation} strict><MotionConfig reducedMotion="user">
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <aside className="side">
        <div className="row between"><Logo to="/app" /><ThemeButton /></div>
        <nav aria-label="Main">{links(items)}</nav>
        <div className="foot-links">
          <Link className="urgent-link" to="/help"><LifeBuoy size={19} aria-hidden /> Urgent help</Link>
          <Link to="/app/diet"><Salad size={19} aria-hidden /> Diet and lifestyle</Link>
          <Link to="/app/medicines"><Pill size={19} aria-hidden /> My medicines</Link>
          <Link to="/app/trends"><ChartNoAxesColumn size={19} aria-hidden /> Trends</Link>
          <button onClick={signOut}><LogOut size={19} aria-hidden /> Sign out</button>
        </div>
      </aside>
      <header className="top-bar"><Logo to="/app" /><div className="row" style={{ '--gap': '.2rem' }}><Link className="link small" to="/help">Urgent help</Link><ThemeButton /></div></header>
      <CallNews appointments={appointments} />
      <main id="main"><Suspense fallback={<Loading full />}><Outlet /></Suspense></main>
      <nav className="tabs" aria-label="Main">{links(items)}</nav>
    </div>
    </MotionConfig></LazyMotion>
  )
}
