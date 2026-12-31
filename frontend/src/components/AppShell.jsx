import { AnimatePresence, LazyMotion, MotionConfig, domMax } from 'framer-motion'
import * as m from 'framer-motion/m'
import { BellRing, CalendarCheck, ChartNoAxesColumn, Ellipsis, House, LifeBuoy, LogOut, MapPin, MessageCircle, NotebookText, Pill, Salad, TestTube, UserRound, UsersRound, X } from 'lucide-react'
import { Suspense, useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { OPEN, useAppointments } from '../lib/appointments'
import { fetchPagesQuietly } from '../lib/pages'
import { profileProgress } from '../lib/profile'
import { useSession } from '../lib/session'
import ProfileNudge from './ProfileNudge'
import Sheet, { SheetItem } from './Sheet'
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

const ITEMS = [
  ['/app', House, 'Home'], ['/app/check', MessageCircle, 'Check'], ['/app/history', NotebookText, 'History'], ['/app/care', MapPin, 'Find care'],
  ['/app/appointments', CalendarCheck, 'Appointments'], ['/app/reminders', BellRing, 'Reminders'], ['/app/tests', TestTube, 'Lab tests'],
  ['/app/family', UsersRound, 'Family'],
]
const EXTRA = [['/app/diet', Salad, 'Diet and lifestyle'], ['/app/medicines', Pill, 'My medicines'], ['/app/trends', ChartNoAxesColumn, 'Trends'], ['/app/profile', UserRound, 'Profile']]
// A phone has room for five tabs: the rest sit under More.
const TABS = ITEMS.slice(0, 4)
const UNDER = [...ITEMS.slice(4), ...EXTRA]
const ease = [0.2, 0.8, 0.2, 1]

export default function AppShell() {
  const { me, signOut } = useSession()
  const { pathname } = useLocation()
  const [more, setMore] = useState(false)
  const closeMore = useCallback(() => setMore(false), [])
  const { data: appointments } = useAppointments(me.can_use_ai_calls)
  const known = profileProgress(me.profile)
  const todo = known.done < known.total && <span className="badge" aria-label={`${known.done} of ${known.total} details added`}>{known.done}/{known.total}</span>
  const attention = appointments?.some((a) => OPEN.includes(a.status) || !a.seen)
  useEffect(fetchPagesQuietly, [])
  const inMore = UNDER.some(([to]) => pathname.startsWith(to))
  const section = pathname.split('/')[2] || 'home'
  const links = (list, pill) => list.map(([to, Icon, label]) => (
    <NavLink key={to} to={to} end={to === '/app'}>
      {({ isActive }) => (
        <>
          {pill && isActive && <m.span layoutId="tab-pill" className="tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <Icon size={20} aria-hidden /> <span>{label}</span>{label === 'Appointments' && attention && <i className="dot" />}
        </>
      )}
    </NavLink>
  ))
  return (
    <LazyMotion features={domMax} strict><MotionConfig reducedMotion="user">
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <aside className="side">
        <div className="row between"><Logo to="/app" /><ThemeButton /></div>
        <nav aria-label="Main">{links(ITEMS)}</nav>
        <div className="foot-links">
          <Link className="urgent-link" to="/help"><LifeBuoy size={19} aria-hidden /> Urgent help</Link>
          {EXTRA.map(([to, Icon, label]) => <NavLink key={to} to={to}><Icon size={19} aria-hidden /> {label}{label === 'Profile' && todo}</NavLink>)}
          <button onClick={signOut}><LogOut size={19} aria-hidden /> Sign out</button>
        </div>
      </aside>
      <header className="top-bar"><Logo to="/app" /><div className="row" style={{ '--gap': '.2rem' }}><Link className="link small" to="/help">Urgent help</Link><ThemeButton /></div></header>
      <CallNews appointments={appointments} />
      <main id="main">
        {me.demo && <p className="demo-bar no-print"><strong>Shared demo: don’t enter real details.</strong> <span>The person and their data are made up. Others with this login can see what you type until it’s wiped each day. By using it you accept the <Link className="link" to="/terms">Terms</Link> and <Link className="link" to="/disclaimer">Medical disclaimer</Link>.</span></p>}
        {!['home', 'check', 'profile'].includes(section) && <ProfileNudge />}
        <Suspense fallback={<Loading full />}>
          <m.div key={section} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease }}><Outlet /></m.div>
        </Suspense>
      </main>
      <nav className="tabs" aria-label="Main">
        {links(TABS, true)}
        <button className={inMore || more ? 'active' : ''} aria-expanded={more} onClick={() => setMore(true)}>
          {inMore && <m.span layoutId="tab-pill" className="tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <Ellipsis size={20} aria-hidden /> <span>More</span>{(attention || todo) && <i className="dot" />}
        </button>
      </nav>
      <Sheet open={more} onClose={closeMore} label="More">
        <nav aria-label="More" onClick={(e) => e.target.closest('a') && closeMore()}>
          {UNDER.map(([to, Icon, label]) => (
            <SheetItem key={to}><NavLink to={to}><Icon size={21} aria-hidden /> {label}{label === 'Appointments' && attention && <i className="dot" />}{label === 'Profile' && todo}</NavLink></SheetItem>
          ))}
          <SheetItem><hr /></SheetItem>
          <SheetItem><Link className="urgent" to="/help"><LifeBuoy size={21} aria-hidden /> Urgent help</Link></SheetItem>
          <SheetItem><button onClick={() => { closeMore(); signOut() }}><LogOut size={21} aria-hidden /> Sign out</button></SheetItem>
        </nav>
      </Sheet>
    </div>
    </MotionConfig></LazyMotion>
  )
}
