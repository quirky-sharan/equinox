import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import DownloadReport from '../components/DownloadReport'
import { Item, Stagger } from '../components/motion'
import { Causes, DoctorPage, ToDo, Verdict } from '../components/ResultParts'
import Today from '../components/Today'
import { ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { day, properName, tel, URGENCY } from '../lib/format'
import { profileLines } from '../lib/profile'
import { clock, longDate, upcoming } from '../lib/routine'

const TEST = { planned: 'To do', booked: 'Booked', done: 'Done' }
const Back = ({ to, children }) => <Link className="link small row" style={{ '--gap': '.35rem', justifySelf: 'start' }} to={to}><ArrowLeft size={16} aria-hidden /> {children}</Link>

/** One relative's check, exactly as they see it, without anything that could change it. */
function TheirCheck({ id, check }) {
  const { data, error, refetch } = useQuery({ queryKey: ['relative', id, check], queryFn: () => api(`/family/${id}/checks/${check}`) })
  usePageTitle(data ? `${properName(data.person.name)}: ${day(data.created_at)}` : 'Family')
  if (error) return <div className="page"><Back to={`/app/family/${id}`}>Back</Back><ErrorNote error={error} retry={error.status === 404 ? undefined : refetch} /></div>
  if (!data) return <Loading full />
  return (
    <div className="page">
      <span className="no-print"><Back to={`/app/family/${id}`}>{properName(data.person.name)}, {day(data.created_at)}</Back></span>
      <Verdict urgency={data.urgency} result={data.result} />
      <Causes result={data.result} />
      <ToDo result={data.result} />
      <div className="row no-print"><DownloadReport assessment={data} person={data.person} className="btn quiet" /></div>
      <DoctorPage assessment={data} person={data.person} />
    </div>
  )
}

function Overview({ id }) {
  // Checked again every minute, so ticks on today's medicines show up while the page is open.
  const { data, error, refetch } = useQuery({ queryKey: ['relative', id], queryFn: () => api(`/family/${id}/overview`), refetchInterval: 60_000 })
  const name = properName(data?.name)
  usePageTitle(name || 'Family')
  if (error) return <div className="page"><Back to="/app/family">Family</Back><ErrorNote error={error} retry={error.status === 404 ? undefined : refetch} /></div>
  if (!data) return <Loading full />
  const next = upcoming(data.visits || [])
  const section = (title, open, body) => open && <Item as="section" className="card stack" style={{ alignContent: 'start' }}><h2 className="h3">{title}</h2>{body}</Item>
  const none = (text) => <p className="muted">{text}</p>
  const age = data.profile?.birth_year && new Date().getFullYear() - data.profile.birth_year
  return (
    <div className="page">
      <Back to="/app/family">Family</Back>
      <h1 className="h1">How <em>{name}</em> is doing</h1>
      {!Object.values(data.shares).some(Boolean) && <p className="lead">{name} isn’t sharing anything with you right now.</p>}
      <Stagger className="columns wide">
        {section('Medicines today', data.medicines, data.medicines?.length ? <Today reminders={data.medicines} /> : none('No reminders set.'))}
        {section('Next appointment', data.visits, next.length ? next.slice(0, 3).map((v) => <p key={v.id}><strong>{longDate(v.date)}{v.time && `, ${clock(v.time)}`}</strong><br />{v.doctor}{v.specialty && ` · ${v.specialty}`}{v.phone && <> · <a className="link" href={tel(v.phone)}>Call</a></>}</p>) : none('Nothing coming up.'))}
        {section('Recent checks', data.checks, data.checks?.length ? (
          <ul className="list">{data.checks.slice(0, 10).map((c) => (
            <li key={c.id} className="entry"><Link className="main" to={`/app/family/${id}/check/${c.id}`}><strong>{c.headline}</strong><span className="small muted">{day(c.created_at)}</span></Link><span className={`pill u-${c.urgency}`}>{URGENCY[c.urgency].short}</span></li>
          ))}</ul>) : none('No checks yet.'))}
        {section('Lab tests', data.tests, data.tests?.length ? (
          <ul className="stack" style={{ '--gap': '.8rem' }}>{data.tests.slice(0, 12).map((t) => <li key={t.id}><p className="row between"><strong>{t.name}</strong><span className="small muted">{TEST[t.status]}{t.date && `, ${longDate(t.date)}`}</span></p>{t.result && <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{t.result}</p>}</li>)}</ul>) : none('No tests noted.'))}
        {section('Health details', data.profile, (
          <dl className="facts">{age && <div><dt>Age</dt><dd>About {age}</dd></div>}{profileLines(data.profile).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>))}
      </Stagger>
      <p className="small muted">You can look, but not change anything. {name} decides what you see. In an emergency, call for help rather than waiting for an update here.</p>
    </div>
  )
}

export default function Relative() {
  const { id, check } = useParams()
  return check ? <TheirCheck key={check} id={id} check={check} /> : <Overview key={id} id={id} />
}
