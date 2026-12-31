import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as m from 'framer-motion/m'
import { ArrowRight, Download, FileText, ListChecks, MapPin, Printer, Salad, Search, Star, Stethoscope } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import CareAdvice from '../components/CareAdvice'
import DownloadReport from '../components/DownloadReport'
import { EmergencyCall } from '../components/HelpLines'
import ReportForm from '../components/ReportForm'
import { Causes, DoctorPage, ToDo, Verdict } from '../components/ResultParts'
import ResultPlan, { usePlanFor } from '../components/ResultPlan'
import { ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { day } from '../lib/format'
import { useFamily } from '../lib/routine'
import { useSession } from '../lib/session'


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

const VIEWS = {
  causes: [Search, 'Possible causes'],
  todo: [ListChecks, 'What to do'],
  food: [Salad, 'Food and habits'],
  care: [Stethoscope, 'Doctor and tests'],
  doctor: [FileText, 'Doctor’s report'],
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

/** Only for people with a connected family: keep one check to yourself. */
function HideFromFamily({ assessment }) {
  const client = useQueryClient()
  const family = useFamily()
  const save = useMutation({
    mutationFn: (hide) => api(`/assessments/${assessment.id}/private`, { method: 'POST', body: { private: hide } }),
    onSuccess: (saved) => {
      client.setQueryData(['assessment', assessment.id], (old) => ({ ...old, ...saved }))
      client.invalidateQueries({ queryKey: ['assessments'] })
    },
  })
  if (!family.data?.length) return null
  return (
    <div className="card stack no-print">
      <label className="switch">
        <span className="stack" style={{ '--gap': '.2rem' }}><strong>Keep this check private</strong><span className="small muted">Your connected family won’t see it, or that it exists.</span></span>
        <input type="checkbox" role="switch" checked={save.isPending ? save.variables : assessment.private} disabled={save.isPending} onChange={(e) => save.mutate(e.target.checked)} />
      </label>
      <ErrorNote error={save.error} />
    </div>
  )
}

export default function Result() {
  const { id } = useParams()
  const { me } = useSession()
  const plan = usePlanFor(id)
  const [, setParams] = useSearchParams()
  const { data, error, refetch } = useQuery({ queryKey: ['assessment', id], queryFn: () => api(`/assessments/${id}`), refetchOnWindowFocus: false })
  usePageTitle(data?.created_at ? `Notes for my doctor, ${day(data.created_at)}` : 'Result')
  if (error) return <div className="page"><ErrorNote error={error} retry={refetch} /></div>
  if (!data) return <Loading full />
  if (data.status !== 'completed') return <Navigate to={`/app/check/${id}`} replace />

  const { result, urgency } = data
  const missing = data.report.questions.length + data.report.profile_missing.length
  // In an emergency nobody should be filling in forms: the report prints as it is.
  const complete = !missing || urgency === 'emergency'
  const openForm = () => {
    setParams({ view: 'doctor' }, { replace: true })
    setTimeout(() => document.getElementById('report-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350)
  }
  return (
    <div className="page">
      <Verdict urgency={urgency} result={result} />
      {(urgency === 'emergency' || urgency === 'urgent') && (
        <section className="card stack no-print">
          {result.red_flags.length > 0 && <p>Warning signs: <strong>{result.red_flags.join('; ')}</strong></p>}
          {urgency === 'emergency' ? <EmergencyCall help={me.help} /> : <p>If it gets worse or comes back, call <a className="link" href={`tel:${me.help.emergency}`}>{me.help.emergency}</a>.</p>}
        </section>
      )}
      <div className="row actions no-print">
        <Link className="btn" to={urgency === 'emergency' ? '/app/care?kind=hospital' : `/app/care?kind=doctor&for=${data.care.specialty.key}&check=${id}`}>
          <MapPin size={19} aria-hidden /> {urgency === 'emergency' ? 'Nearest hospitals' : 'Find a doctor'}</Link>
        {complete ? <DownloadReport assessment={data} person={me} className="btn quiet" />
          : <button className="btn quiet" onClick={openForm}><Download size={19} aria-hidden /> Download PDF</button>}
      </div>
      <Views views={urgency === 'emergency' ? ['causes', 'todo', 'doctor'] : ['causes', 'todo', 'food', 'care', 'doctor']}>
        {(view) => ({
          causes: <Causes result={result} />,
          todo: <ToDo result={result} food={!(plan.data?.plan || plan.data?.ai_plan)} />,
          food: <ResultPlan id={id} />,
          care: <CareAdvice assessment={data} />,
          doctor: complete ? (
            <div className="stack">
              <p className="muted no-print">{missing
                ? 'You can download this as it is, so nothing holds you up. Some questions a doctor may ask are still open.'
                : 'Your report is complete. Download it and show it to your doctor. It has your answers word for word, so nothing gets lost in a retelling.'}</p>
              <div className="row no-print"><DownloadReport assessment={data} person={me} /><button className="btn quiet" onClick={() => window.print()}><Printer size={19} aria-hidden /> Print</button></div>
              <DoctorPage assessment={data} person={me} />
            </div>
          ) : <ReportForm assessment={data} />,
        })[view]}
      </Views>
      <HideFromFamily assessment={data} />
      <Rate assessment={data} />
    </div>
  )
}
