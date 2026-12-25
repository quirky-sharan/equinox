import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as m from 'framer-motion/m'
import { ArrowRight, ArrowUpRight, FileText, ListChecks, MapPin, Printer, Salad, Search, Star } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { EmergencyCall } from '../components/HelpLines'
import { Item, Stagger } from '../components/motion'
import ResultPlan, { usePlanFor } from '../components/ResultPlan'
import { ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { day, URGENCY } from '../lib/format'
import { useSession } from '../lib/session'

const FIT = { strong: [3, 'Fits well'], possible: [2, 'Could fit'], less_likely: [1, 'Less likely'] }
const PROFILE = { sex: 'Sex', height_cm: 'Height (cm)', weight_kg: 'Weight (kg)', blood_group: 'Blood group', conditions: 'Conditions', medications: 'Medicines', allergies: 'Allergies', family_history: 'Family history', habits: 'Habits' }

function Rate({ assessment }) {
  const client = useQueryClient()
  const [stars, setStars] = useState(assessment.rating || 0)
  const [text, setText] = useState('')
  const save = useMutation({
    mutationFn: () => api(`/assessments/${assessment.id}/rating`, { method: 'POST', body: { rating: stars, text } }),
    onSuccess: () => client.setQueryData(['assessment', assessment.id], (old) => ({ ...old, rating: stars })),
  })
  if (assessment.rating) return <p className="muted">Thank you. You rated this {assessment.rating} out of 5.</p>
  return (
    <div className="stack no-print">
      <h2 className="h3">Was this useful?</h2>
      <div className="stars" role="group" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => <button key={n} className={`icon-btn ${n <= stars ? 'on' : ''}`} aria-label={`${n} out of 5`} aria-pressed={n === stars} onClick={() => setStars(n)}><Star /></button>)}
      </div>
      {stars > 0 && (
        <>
          <label className="field"><span>Anything wrong or missing? (optional)</span><textarea className="input" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <ErrorNote error={save.error} retry={() => save.mutate()} />
          <button className="btn" style={{ justifySelf: 'start' }} disabled={save.isPending} onClick={() => save.mutate()}>Send</button>
        </>
      )}
    </div>
  )
}

/** Word for word on purpose: a doctor should read what was said, not an AI's retelling of it. */
function DoctorPage({ assessment, me }) {
  const { result, messages } = assessment
  const pairs = messages.flatMap((m, i) => (m.role === 'user' ? [[messages[i - 1]?.content, m.content]] : []))
  const details = Object.entries(PROFILE).filter(([key]) => me.profile[key])
  return (
    <article className="paper" lang="en">
      <header className="row between" style={{ alignItems: 'end' }}>
        <div><h2 className="h2">Notes for my doctor</h2><p className="muted small">Prepared with Pulse, an AI tool. Not a diagnosis.</p></div>
        <p className="small">{day(assessment.created_at)}</p>
      </header>
      <hr />
      <section className="stack" style={{ '--gap': '.3rem' }}>
        <p><strong>{me.name}</strong>, born {me.birth_year}</p>
        {details.map(([key, label]) => <p key={key} className="small"><span className="muted">{label}:</span> {me.profile[key]}</p>)}
        {!details.length && <p className="small muted">No health details added.</p>}
      </section>
      <section><p className="label">Main problem (AI summary)</p><p>{result.clinician_note.chief_complaint}</p></section>
      {result.red_flags?.length > 0 && <section><p className="label">Warning signs detected</p><p><strong>{result.red_flags.join('; ')}</strong></p></section>}
      <section><p className="label" style={{ marginBottom: '.6rem' }}>What was asked and answered, word for word</p>
        <dl className="talk">{pairs.map(([question, answer], i) => <div key={i}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl></section>
      <section><p className="label">Could be considered (AI suggestion)</p><p>{result.possibilities.map((p) => p.name).join('; ')}. {result.clinician_note.considerations}</p></section>
      {result.questions_for_doctor.length > 0 && <section><p className="label">My questions</p><ol className="ticks">{result.questions_for_doctor.map((q) => <li key={q}>{q}</li>)}</ol></section>}
    </article>
  )
}

const VIEWS = {
  causes: [Search, 'Possible causes'],
  todo: [ListChecks, 'What to do'],
  food: [Salad, 'Food and habits'],
  doctor: [FileText, 'Doctor’s notes'],
}

/** The long result in parts, one at a time: a sticky row of tabs under the verdict, kept in the address. */
function Views({ views, children }) {
  const [params, setParams] = useSearchParams()
  const mark = useRef(null)
  const bar = useRef(null)
  const asked = params.get('view')
  const view = views.includes(asked) ? asked : views[0]
  const [from, setFrom] = useState(view)
  const go = (next) => {
    setFrom(view)
    setParams((old) => { const p = new URLSearchParams(old); p.set('view', next); return p }, { replace: true })
    // Scrolled down past the tabs? Start the new part at its top, just under the stuck tabs, not in its middle.
    const top = mark.current?.getBoundingClientRect().top
    if (top < 0) window.scrollTo({ top: window.scrollY + top - parseFloat(getComputedStyle(bar.current).top || 0) })
  }
  const keys = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    const next = views[(views.indexOf(view) + step + views.length) % views.length]
    go(next)
    document.getElementById(`tab-${next}`)?.focus()
  }
  const after = views[views.indexOf(view) + 1]
  const direction = views.indexOf(view) >= views.indexOf(from) ? 1 : -1
  return (
    <>
      <div ref={mark} className="view-mark" aria-hidden />
      <div ref={bar} className="view-bar no-print">
        <div className="segments" role="tablist" aria-label="Parts of your result" onKeyDown={keys}>
          {views.map((key) => {
            const [Icon, label] = VIEWS[key]
            return (
              <button key={key} id={`tab-${key}`} role="tab" aria-selected={key === view} aria-controls="view-panel" tabIndex={key === view ? 0 : -1} onClick={() => go(key)}>
                <Icon size={17} aria-hidden /> {label}
              </button>
            )
          })}
        </div>
      </div>
      <m.div key={view} id="view-panel" role="tabpanel" aria-labelledby={`tab-${view}`} className="stack view-panel" style={{ '--gap': 'clamp(1.5rem, 3vw, 2.4rem)' }}
        initial={{ opacity: 0, x: 28 * direction }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}>
        {children(view)}
        {after && (
          <button className="btn quiet next-view no-print" onClick={() => go(after)}>
            Next: {VIEWS[after][1]} <ArrowRight size={18} aria-hidden />
          </button>
        )}
      </m.div>
      {view !== 'doctor' && <div className="print-only">{children('doctor')}</div>}
    </>
  )
}

export default function Result() {
  const { id } = useParams()
  const { me } = useSession()
  const plan = usePlanFor(id)
  const { data, error, refetch } = useQuery({ queryKey: ['assessment', id], queryFn: () => api(`/assessments/${id}`), refetchOnWindowFocus: false })
  usePageTitle(data?.created_at ? `Notes for my doctor, ${day(data.created_at)}` : 'Result')
  if (error) return <div className="page"><ErrorNote error={error} retry={refetch} /></div>
  if (!data) return <Loading full />
  if (data.status !== 'completed') return <Navigate to={`/app/check/${id}`} replace />

  const { result, urgency } = data
  const list = (title, items) => items.length > 0 && <Item as="section" className="card"><h2 className="h3">{title}</h2><ul className="ticks">{items.map((item) => <li key={item}>{item}</li>)}</ul></Item>
  return (
    <div className="page">
      <m.section className={`verdict u-${urgency} no-print`} initial={{ opacity: 0, y: 18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}>
        <span className="pill">{URGENCY[urgency].label}</span>
        <h1 className="h1">{result.headline}</h1>
        <p className="lead">{result.explanation}</p>
        <p><strong>{result.who_to_see}</strong>{result.when_to_go && <>, {result.when_to_go.charAt(0).toLowerCase() + result.when_to_go.slice(1)}</>}</p>
      </m.section>
      {(urgency === 'emergency' || urgency === 'urgent') && (
        <section className="card stack no-print">
          {result.red_flags.length > 0 && <p>Warning signs: <strong>{result.red_flags.join('; ')}</strong></p>}
          {urgency === 'emergency' ? <EmergencyCall help={me.help} /> : <p>If it gets worse or comes back, call <a className="link" href={`tel:${me.help.emergency}`}>{me.help.emergency}</a>.</p>}
        </section>
      )}
      <div className="row actions no-print">
        <Link className="btn" to="/app/care"><MapPin size={19} aria-hidden /> Find care <span className="wide-text">nearby</span></Link>
        <button className="btn quiet" onClick={() => window.print()}><Printer size={19} aria-hidden /> <span className="wide-text">Print or save as PDF</span><span className="phone-text">Print or PDF</span></button>
      </div>
      <Views views={urgency === 'emergency' ? ['causes', 'todo', 'doctor'] : ['causes', 'todo', 'food', 'doctor']}>
        {(view) => ({
          causes: (
            <section className="no-print">
              <h2 className="h2">What it could be</h2>
              <p className="muted">Things to raise with a doctor. This is not a diagnosis.</p>
              <Stagger as="ul" gap={0.08} delay={0.1}>
                {result.possibilities.map((p) => (
                  <Item as="li" key={p.name} className="maybe">
                    <div className="row between"><h3 className="h3">{p.name}</h3>
                      <span className="row small" style={{ '--gap': '.6rem' }}><span className="fit" aria-hidden>{[1, 2, 3].map((n) => <i key={n} className={n <= FIT[p.fit][0] ? 'on' : ''} />)}</span>{FIT[p.fit][1]}</span></div>
                    <p>{p.why}</p>
                    {p.sources.length > 0
                      ? <p className="row small" style={{ '--gap': '.2rem 1rem' }}>{p.sources.map((n) => result.sources[n - 1]).filter(Boolean).map((s) => <a key={s.url} className="link" href={s.url} target="_blank" rel="noreferrer">{s.publisher || 'MedlinePlus'}: {s.title} <ArrowUpRight size={13} style={{ display: 'inline' }} aria-hidden /></a>)}</p>
                      : <p className="small muted">No source found for this one. Treat it with extra care.</p>}
                  </Item>
                ))}
              </Stagger>
            </section>
          ),
          todo: (
            <Stagger className="columns no-print" gap={0.07}>
              {list('Get help sooner if', result.watch_for)}
              {list('What can help', result.do)}
              {list('Better to avoid', result.avoid)}
              {!(plan.data?.plan || plan.data?.ai_plan) && list('Food and drink', result.food_and_drink)}
              {result.profile_notes.length > 0 && <Item as="section" className="card"><h2 className="h3">Because of your profile</h2><ul className="ticks">{result.profile_notes.map((n) => <li key={n.title}><strong>{n.title}.</strong> {n.detail}</li>)}</ul></Item>}
            </Stagger>
          ),
          food: <ResultPlan id={id} />,
          doctor: (
            <div className="stack">
              <p className="muted no-print">Show this to your doctor, or print it. It has your answers word for word, so nothing gets lost in a retelling.</p>
              <DoctorPage assessment={data} me={me} />
            </div>
          ),
        })[view]}
      </Views>
      <Rate assessment={data} />
    </div>
  )
}
