import { useMutation, useQueryClient } from '@tanstack/react-query'
import * as m from 'framer-motion/m'
import { useState } from 'react'
import { api } from '../lib/api'
import { useSession } from '../lib/session'
import { Crisis, Emergency } from './GetHelp'
import { ErrorNote } from './ui'

const DONT_KNOW = 'I don’t know'
const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const DETAILS = {
  sex: { question: 'What is your sex?', choices: [['female', 'Female'], ['male', 'Male'], ['other', 'Other'], ['undisclosed', 'Prefer not to say']] },
  height_cm: { question: 'How tall are you, in centimetres?', hint: 'A good guess is fine. 5 ft 6 in is about 168 cm.', number: [50, 260, 1] },
  weight_kg: { question: 'How much do you weigh, in kilograms?', hint: 'A good guess is fine.', number: [20, 400, 0.1] },
  blood_group: { question: 'What is your blood group?', choices: [...BLOOD.map((b) => [b, b]), ['unknown', 'I don’t know']] },
  allergies: { question: 'Are you allergic to anything, such as a medicine or food?', options: ['None that I know of'] },
  medications: { question: 'Which medicines, vitamins or supplements do you take?', options: ['None'] },
  conditions: { question: 'Do you have any ongoing conditions, or past operations?', options: ['None'] },
  family_history: { question: 'Do any illnesses run in your family?', options: ['None that I know of', DONT_KNOW] },
  habits: { question: 'Do you smoke, drink alcohol, or work nights?', options: ['None of these'] },
}

function Question({ n, name, question, hint, options = [], choices, number, value, onChange, unanswered }) {
  const label = `q-${name}`
  const pick = choices || options.map((o) => [o, o])
  return (
    <li className={`ask ${unanswered ? 'open' : ''}`} id={`ask-${name}`}>
      <p id={label} className="ask-title"><span className="muted">{n}.</span> {question}</p>
      {hint && <p className="small muted">{hint}</p>}
      {pick.length > 0 && (
        <div className="chips" role="group" aria-labelledby={label}>
          {pick.map(([key, text]) => <button type="button" key={key} className="chip" aria-pressed={value === key} onClick={() => onChange(value === key ? '' : key)}>{text}</button>)}
        </div>
      )}
      {number && <input className="input" style={{ maxWidth: '12rem' }} type="number" inputMode="decimal" min={number[0]} max={number[1]} step={number[2]} aria-labelledby={label} value={value} onChange={(e) => onChange(e.target.value)} />}
      {!number && !choices && (
        <textarea className="input" rows={1} maxLength={600} aria-labelledby={label} placeholder={pick.length ? 'or in your own words' : 'In your own words'}
          value={pick.some(([key]) => key === value) ? '' : value} onChange={(e) => onChange(e.target.value)} />
      )}
    </li>
  )
}

/** What a doctor would ask that hasn't been answered yet. The report is made once nothing is missing. */
export default function ReportForm({ assessment }) {
  const { me, setMe } = useSession()
  const client = useQueryClient()
  const { questions, profile_missing: missing } = assessment.report
  const [answers, setAnswers] = useState({})
  const [tried, setTried] = useState(false)
  const [outcome, setOutcome] = useState(null)
  const show = (data) => client.setQueryData(['assessment', assessment.id], data)

  const asks = [
    ...questions.map((q) => ({ name: q.key, question: q.question, options: [...q.options, DONT_KNOW] })),
    ...missing.map((key) => ({ name: `me-${key}`, ...DETAILS[key] })),
  ]
  const value = (name) => answers[name] ?? ''
  const open = asks.filter((a) => !String(value(a.name)).trim())

  const save = useMutation({
    mutationFn: async () => {
      let saved = null
      if (questions.length) {
        saved = await api(`/assessments/${assessment.id}/report`, { method: 'POST', body: { answers: Object.fromEntries(questions.map((q) => [q.key, value(q.key).trim()])) } })
        if (saved.kind === 'crisis') return saved
      }
      if (missing.length) {
        const added = Object.fromEntries(missing.map((key) => [key, DETAILS[key].number ? Number(value(`me-${key}`)) : value(`me-${key}`).trim()]))
        setMe(await api('/me', { method: 'PATCH', body: { profile: { ...me.profile, ...added } } }))
      }
      return { kind: saved?.kind || 'saved', assessment: await api(`/assessments/${assessment.id}`) }
    },
    onSuccess: (result) => {
      setTried(false)
      if (result.kind === 'saved') return show(result.assessment) // a new answer can bring one more question
      setOutcome(result)
      client.invalidateQueries({ queryKey: ['assessments'] })
    },
    // Half may be saved already: ask again only for what is still missing.
    onError: () => client.invalidateQueries({ queryKey: ['assessment', assessment.id] }),
  })
  const dismiss = useMutation({ mutationFn: () => api(`/assessments/${assessment.id}/dismiss-warning`, { method: 'POST' }), onSuccess: show })

  if (outcome?.kind === 'crisis') return <Crisis />
  const submit = (e) => {
    e.preventDefault()
    setTried(true)
    if (open.length) document.getElementById(`ask-${open[0].name}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    else save.mutate()
  }
  const done = asks.length - open.length
  return (
    <>
      <form id="report-form" className="card stack no-print" style={{ '--gap': '1.4rem' }} noValidate onSubmit={submit}>
        <header className="stack" style={{ '--gap': '.6rem' }}>
          <h2 className="h2">Let’s finish your <em>doctor’s report</em></h2>
          <p className="muted">Your doctor will want to know {asks.length === 1 ? 'one more thing' : `these ${asks.length} things`}. Answer them once and your report is ready to download as a PDF.</p>
          <div className="row" style={{ '--gap': '.8rem' }}>
            <div className="progress" role="progressbar" aria-label="Answered" aria-valuemin={0} aria-valuemax={asks.length} aria-valuenow={done}><i style={{ transform: `scaleX(${done / asks.length})` }} /></div>
            <span className="small muted">{done} of {asks.length}</span>
          </div>
        </header>
        <ol className="asks">
          {asks.map((ask, i) => <Question key={ask.name} n={i + 1} {...ask} value={value(ask.name)} unanswered={tried && open.includes(ask)} onChange={(next) => setAnswers((old) => ({ ...old, [ask.name]: next }))} />)}
        </ol>
        {tried && open.length > 0 && <p className="note bad" role="alert">{open.length === 1 ? 'One question still needs' : `${open.length} questions still need`} an answer. “I don’t know” is a fine answer.</p>}
        <ErrorNote error={save.error} />
        <m.button className="btn big" style={{ justifySelf: 'start' }} disabled={save.isPending} whileTap={{ scale: 0.98 }}>{save.isPending ? 'Saving…' : 'Make my report'}</m.button>
        {missing.length > 0 && <p className="small muted">Health details about you are saved to your profile, so you won’t be asked again.</p>}
      </form>
      <p className="print-only">This report isn’t finished yet. Open the doctor’s report in Pulse, answer the remaining questions, then download it.</p>
      {outcome?.kind === 'emergency' && (
        <Emergency flags={outcome.assessment.red_flags} help={me.help} busy={dismiss.isPending} error={dismiss.error} onward="show my report" onContinue={() => dismiss.mutate()} />
      )}
    </>
  )
}
