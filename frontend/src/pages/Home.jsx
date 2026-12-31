import { useQuery } from '@tanstack/react-query'
import * as m from 'framer-motion/m'
import { ArrowRight, BellRing, CalendarCheck, NotebookText, Pill, Salad, Stethoscope, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Item, Stagger } from '../components/motion'
import SiteFooter from '../components/SiteFooter'
import Today from '../components/Today'
import { ErrorNote, Loading, usePageTitle } from '../components/ui'
import Doctor from '../doctor/Doctor'
import { api } from '../lib/api'
import { day, properName, URGENCY } from '../lib/format'
import { profileProgress } from '../lib/profile'
import { clock, dateOf, dosesOn, longDate, upcoming, useReminders, useVisits } from '../lib/routine'
import { useSession } from '../lib/session'

const greeting = () => {
  const hour = new Date().getHours()
  return hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

/** What today holds, for people who keep reminders or appointments here. Nothing otherwise. */
function Agenda() {
  const { data: reminders, change } = useReminders()
  const { data: visits } = useVisits()
  const doses = reminders ? dosesOn(reminders, dateOf()) : []
  const next = upcoming(visits || [])[0]
  if (!doses.length && !next) return null
  return (
    <section className="card stack">
      <div className="row between"><h2 className="h2">Today</h2>{doses.length > 0 && <Link className="link small" to="/app/reminders">All reminders</Link>}</div>
      {doses.length > 0 && <Today reminders={reminders} busy={change.isPending} onTick={(d, taken) => change.mutate({ to: `/${d.id}/doses`, body: { date: d.date, time: d.time, taken } })} />}
      <ErrorNote error={change.error} />
      {next && <Link className="next-visit" to="/app/appointments"><CalendarCheck size={20} aria-hidden /><span><strong>{next.date === dateOf() ? 'Today' : longDate(next.date)}{next.time && `, ${clock(next.time)}`}</strong> · {next.doctor}</span></Link>}
    </section>
  )
}

export default function Home() {
  usePageTitle('Home')
  const { me } = useSession()
  const history = useQuery({ queryKey: ['assessments'], queryFn: () => api('/assessments') })
  const { done, total } = profileProgress(me.profile)
  return (
    <>
      <div className="page">
        <m.section className="hello" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}>
          <div>
            <h1 className="h1">{greeting()}, <em>{properName(me.name).split(' ')[0]}</em></h1>
            <p>Tell me what’s bothering you. It usually takes about three minutes.</p>
            <Link className="btn big" to="/app/check">Start a check <ArrowRight size={20} aria-hidden /></Link>
          </div>
          <Doctor mood="greet" />
        </m.section>
        {done < total && (
          <section className="knows">
            <div>
              <h2 className="h2">Complete your profile for <em>more accurate results</em></h2>
              <p>With your medicines, allergies and past conditions it asks better questions and spots risky combinations. It takes about a minute and it’s your choice.</p>
            </div>
            <div className="stack">
              <p className="label" id="knows-label">{done} of {total} details added</p>
              <div className="progress" role="progressbar" aria-labelledby="knows-label" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ transform: `scaleX(${done / total})` }} /></div>
              <Link className="btn" to="/app/profile">{done ? 'Finish my profile' : 'Complete my profile'}</Link>
            </div>
          </section>
        )}
        <Agenda />
        <Stagger className="tiles home-tiles" inView delay={0.1}>
          <Item className="tile-wrap"><Link className="card tile" to="/app/care"><Stethoscope aria-hidden /><h2 className="h3">Find a doctor</h2>
            <p className="muted small">The right kind of doctor near you, with a number to call or a site to book on.</p></Link></Item>
          <Item className="tile-wrap"><Link className="card tile" to="/app/reminders"><BellRing aria-hidden /><h2 className="h3">Medicine reminders</h2>
            <p className="muted small">Write down what you take and when, and let your phone ring for it.</p></Link></Item>
          <Item className="tile-wrap"><Link className="card tile" to="/app/family"><UsersRound aria-hidden /><h2 className="h3">Family</h2>
            <p className="muted small">Connect with people you trust and see how each other is doing.</p></Link></Item>
          <Item className="tile-wrap"><Link className="card tile" to="/app/diet"><Salad aria-hidden /><h2 className="h3">Diet and lifestyle</h2>
            <p className="muted small">What to eat, what to avoid and daily habits for 31 conditions, with foods from your country.</p></Link></Item>
          <Item className="tile-wrap"><Link className="card tile" to="/app/medicines"><Pill aria-hidden /><h2 className="h3">Already diagnosed?</h2>
            <p className="muted small">Add your medicines to see side effects and what helps, what to eat, and “can I eat this?”.</p></Link></Item>
          <Item className="tile-wrap"><Link className="card tile" to="/app/history"><NotebookText aria-hidden /><h2 className="h3">Take it to your doctor</h2>
            <p className="muted small">Every finished check makes a report you can download as a PDF.</p></Link></Item>
        </Stagger>
        <section className="stack">
          <h2 className="h2">Recent checks</h2>
          {history.isPending && <Loading />}
          <ErrorNote error={history.error} retry={history.refetch} />
          {history.data?.length === 0 && <p className="muted">Nothing yet. Your finished checks will show up here. Only you can see them, and family you choose to connect.</p>}
          {history.data?.length > 0 && (
            <Stagger as="ul" className="list">
              {history.data.slice(0, 3).map((item) => (
                <Item as="li" key={item.id} className="entry">
                  <Link className="main" to={`/app/results/${item.id}`}><span className="h3">{item.headline}</span><span className="small muted">{day(item.created_at)}</span></Link>
                  <span className={`pill u-${item.urgency}`}>{URGENCY[item.urgency].short}</span>
                </Item>
              ))}
            </Stagger>
          )}
        </section>
      </div>
      <SiteFooter />
    </>
  )
}
