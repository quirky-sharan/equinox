import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, MapPin, Printer, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { EmergencyCall } from '../components/HelpLines'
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
  const list = (title, items) => items.length > 0 && <section className="card"><h2 className="h3">{title}</h2><ul className="ticks">{items.map((item) => <li key={item}>{item}</li>)}</ul></section>
  return (
    <div className="page">
      <section className={`verdict u-${urgency} no-print`}>
        <span className="pill">{URGENCY[urgency].label}</span>
        <h1 className="h1">{result.headline}</h1>
        <p className="lead">{result.explanation}</p>
        <p><strong>{result.who_to_see}</strong>{result.when_to_go && <>, {result.when_to_go.charAt(0).toLowerCase() + result.when_to_go.slice(1)}</>}</p>
      </section>
      {(urgency === 'emergency' || urgency === 'urgent') && (
        <section className="card stack no-print">
          {result.red_flags.length > 0 && <p>Warning signs: <strong>{result.red_flags.join('; ')}</strong></p>}
          {urgency === 'emergency' ? <EmergencyCall help={me.help} /> : <p>If it gets worse or comes back, call <a className="link" href={`tel:${me.help.emergency}`}>{me.help.emergency}</a>.</p>}
        </section>
      )}
      <div className="row no-print">
        <Link className="btn" to="/app/care"><MapPin size={19} aria-hidden /> Find care nearby</Link>
        <button className="btn quiet" onClick={() => window.print()}><Printer size={19} aria-hidden /> Print or save as PDF</button>
      </div>
      <section className="no-print">
        <h2 className="h2">What it could be</h2>
        <p className="muted">Things to raise with a doctor. This is not a diagnosis.</p>
        <ul>
          {result.possibilities.map((p) => (
            <li key={p.name} className="maybe">
              <div className="row between"><h3 className="h3">{p.name}</h3>
                <span className="row small" style={{ '--gap': '.6rem' }}><span className="fit" aria-hidden>{[1, 2, 3].map((n) => <i key={n} className={n <= FIT[p.fit][0] ? 'on' : ''} />)}</span>{FIT[p.fit][1]}</span></div>
              <p>{p.why}</p>
              {p.sources.length > 0
                ? <p className="row small" style={{ '--gap': '.2rem 1rem' }}>{p.sources.map((n) => result.sources[n - 1]).filter(Boolean).map((s) => <a key={s.url} className="link" href={s.url} target="_blank" rel="noreferrer">{s.publisher || 'MedlinePlus'}: {s.title} <ArrowUpRight size={13} style={{ display: 'inline' }} aria-hidden /></a>)}</p>
                : <p className="small muted">No source found for this one. Treat it with extra care.</p>}
            </li>
          ))}
        </ul>
      </section>
      <div className="columns no-print">
        {list('Get help sooner if', result.watch_for)}
        {list('What can help', result.do)}
        {list('Better to avoid', result.avoid)}
        {!(plan.data?.plan || plan.data?.ai_plan) && list('Food and drink', result.food_and_drink)}
        {result.profile_notes.length > 0 && <section className="card"><h2 className="h3">Because of your profile</h2><ul className="ticks">{result.profile_notes.map((n) => <li key={n.title}><strong>{n.title}.</strong> {n.detail}</li>)}</ul></section>}
      </div>
      {urgency !== 'emergency' && <ResultPlan id={id} />}
      <DoctorPage assessment={data} me={me} />
      <Rate assessment={data} />
    </div>
  )
}
