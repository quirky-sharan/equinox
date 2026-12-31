import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Check, MapPin, Stethoscope, TestTube, Video } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { Item, Stagger } from './motion'
import { Dialog, ErrorNote } from './ui'

/** Links to other companies' websites. Pulse sends them nothing. */
export function Places({ places }) {
  return (
    <ul className="row" style={{ '--gap': '.5rem' }}>
      {places.map((p) => <li key={p.name}><a className="chip link-chip" href={p.url} target="_blank" rel="noreferrer">{p.name} <ArrowUpRight size={15} aria-hidden /></a></li>)}
    </ul>
  )
}

export function VideoVisit() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="btn quiet" onClick={() => setOpen(true)}><Video size={19} aria-hidden /> Video consultation</button>
      {open && (
        <Dialog title="Video consultation" onClose={() => setOpen(false)}>
          <p>This feature is not available in this version.</p>
          <button className="btn" style={{ justifySelf: 'start' }} onClick={() => setOpen(false)}>OK</button>
        </Dialog>
      )}
    </>
  )
}

function Test({ test, checkId }) {
  const add = useMutation({ mutationFn: () => api('/tests', { method: 'POST', body: { test_id: test.id, assessment_id: checkId } }) })
  return (
    <Item as="li" className="card stack" style={{ '--gap': '.55rem', alignContent: 'start' }}>
      <h3 className="h3">{test.name}</h3>
      <p>{test.why}</p>
      <p className="small muted">{test.sample}. {test.prep}</p>
      <ErrorNote error={add.error} />
      {add.isSuccess
        ? <p className="small row" style={{ '--gap': '.4rem' }} role="status"><Check size={17} aria-hidden /> In your <Link className="link" to="/app/tests">lab tests</Link></p>
        : <button className="btn quiet" style={{ justifySelf: 'start' }} disabled={add.isPending} onClick={() => add.mutate()}>{add.isPending ? 'Adding…' : 'Add to my tests'}</button>}
    </Item>
  )
}

/** Which kind of doctor fits, how to reach one, and the tests they may order. */
export default function CareAdvice({ assessment }) {
  const { specialty, tests } = assessment.care
  const options = useQuery({ queryKey: ['care-options', specialty.key, ''], queryFn: () => api(`/care/options?specialty=${specialty.key}`), staleTime: Infinity })
  const general = specialty.key === 'general'
  return (
    <div className="stack no-print" style={{ gap: 'clamp(1.75rem, 3.5vw, 2.75rem)' }}>
      <section className="card stack specialist">
        <div className="row" style={{ '--gap': '1rem', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <span className="round" aria-hidden><Stethoscope size={24} /></span>
          <div>
            <p className="label">{assessment.urgency === 'self_care' ? 'If it doesn’t settle, the right doctor is a' : 'The right doctor for this'}</p>
            <h2 className="h2">{specialty.who}</h2>
            <p className="muted">{general ? 'They can examine you, treat most problems and send you to a specialist if you need one.'
              : `${specialty.plain.charAt(0).toUpperCase()}${specialty.plain.slice(1)}. Not sure, or can’t get one soon? A general physician can examine you first and refer you.`}</p>
          </div>
        </div>
        <div className="row">
          <Link className="btn" to={`/app/care?kind=doctor&for=${specialty.key}&check=${assessment.id}`}><MapPin size={19} aria-hidden /> Find one near me</Link>
          <VideoVisit />
        </div>
        {options.data?.booking.length > 0 && <div className="stack" style={{ '--gap': '.5rem' }}><p className="label">Or book online</p><Places places={options.data.booking} /></div>}
      </section>

      <section className="stack">
        <h2 className="h2 row" style={{ '--gap': '.6rem' }}><TestTube aria-hidden /> Tests your doctor <em>may ask for</em></h2>
        {tests.length === 0
          ? <p className="muted">No lab test is usually needed for this. Your doctor may still order one after examining you.</p>
          : (
            <>
              <p className="muted">Check with a doctor before you pay for any of these: they may need fewer, or different ones.</p>
              <Stagger as="ul" className="columns">{tests.map((t) => <Test key={t.id} test={t} checkId={assessment.id} />)}</Stagger>
              <div className="stack" style={{ '--gap': '.6rem' }}>
                {options.data?.labs.length > 0 && <><p className="label">Book a test online</p><Places places={options.data.labs} /></>}
                <p><Link className="link" to="/app/care?kind=lab">Labs near me</Link></p>
              </div>
            </>
          )}
      </section>
      <p className="small muted">These are outside websites. Pulse isn’t paid by them, doesn’t run them and sends them nothing about you.</p>
    </div>
  )
}
