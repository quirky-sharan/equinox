import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as m from 'framer-motion/m'
import { ArrowUp, Mic, Square, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { CrisisCall, EmergencyCall } from '../components/HelpLines'
import { Item, Stagger } from '../components/motion'
import { Dialog, Dots, ErrorNote, Loading, usePageTitle } from '../components/ui'
import Doctor from '../doctor/Doctor'
import { api } from '../lib/api'
import { useSession } from '../lib/session'
import { draft, recall, remember } from '../lib/store'
import { canListen, canSpeak, hush, listen, speak } from '../lib/voice'

export default function Check() {
  usePageTitle('Check')
  const { id } = useParams()
  return id ? <Conversation key={id} id={id} /> : <Begin />
}

function Begin() {
  const client = useQueryClient()
  const started = useQuery({
    queryKey: ['start'], gcTime: 0, staleTime: 0, retry: false, refetchOnWindowFocus: false,
    queryFn: async () => {
      const assessment = await api('/assessments', { method: 'POST' })
      client.setQueryData(['assessment', assessment.id], assessment)
      return assessment.id
    },
  })
  if (started.data) return <Navigate to={`/app/check/${started.data}`} replace />
  if (started.error) {
    return (
      <div className="center-page">
        <h1 className="h2">We can’t start a check <em>right now</em></h1>
        <ErrorNote error={started.error} retry={started.error.status === 429 ? undefined : started.refetch} />
        <div className="row"><Link className="btn" to="/app/care">Find care nearby</Link><Link className="btn quiet" to="/help">Urgent help</Link></div>
      </div>
    )
  }
  return <Loading full />
}

function Crisis() {
  const { me } = useSession()
  return (
    <div className="page narrow">
      <div style={{ width: '12rem' }}><Doctor mood="concerned" /></div>
      <h1 className="h1">I’m really glad <em>you said that.</em></h1>
      <p className="lead">What you’re carrying sounds heavy, and you deserve a real person to talk to right now, not an AI. The people below are trained, kind, and used to hearing exactly this.</p>
      <CrisisCall help={me.help} />
      <div className="card stack">
        <h2 className="h3">If you might act on it, or you’ve already hurt yourself</h2>
        <EmergencyCall help={me.help} />
        <p className="muted">If you can, move away from anything you could use to hurt yourself, and ask someone to stay with you.</p>
      </div>
      <p className="small muted">We didn’t save that message or send it to any AI.</p>
    </div>
  )
}

function Emergency({ flags, help, onContinue, busy, error }) {
  return (
    <Dialog title="Please get help now" closable={false}>
      <p>What you described can be a sign of something serious:</p>
      <ul className="ticks" style={{ marginTop: 0 }}>{flags.map((flag) => <li key={flag}><strong>{flag}</strong></li>)}</ul>
      <EmergencyCall help={help} />
      <p className="muted small">Don’t drive yourself. If you can, unlock the door and tell someone near you. <Link className="link" to="/app/care">Nearest hospitals</Link></p>
      <ErrorNote error={error} retry={onContinue} />
      <button className="link small" style={{ justifySelf: 'start' }} disabled={busy} onClick={onContinue}>This isn’t happening now, continue the check</button>
    </Dialog>
  )
}

function Conversation({ id }) {
  const { me } = useSession()
  const client = useQueryClient()
  const navigate = useNavigate()
  const key = ['assessment', id]
  const { data, error, refetch } = useQuery({ queryKey: key, queryFn: () => api(`/assessments/${id}`), refetchOnWindowFocus: false })
  const [text, setText] = useState(draft.take)
  const [pending, setPending] = useState('') // the answer on its way
  const [choices, setChoices] = useState([])
  const [warning, setWarning] = useState(false)
  const [distress, setDistress] = useState(false)
  const [talking, setTalking] = useState(false)
  const [aloud, setAloud] = useState(() => canSpeak && recall('aloud') === '1')
  const [stopListening, setStopListening] = useState(null)
  const [micError, setMicError] = useState('')
  const end = useRef(null)
  const input = useRef(null)
  const talkTimer = useRef(0)

  const say = (line) => {
    clearTimeout(talkTimer.current)
    setTalking(true)
    if (aloud) speak(line, () => setTalking(false))
    else talkTimer.current = setTimeout(() => setTalking(false), Math.min(4200, 700 + line.length * 28))
  }

  const send = useMutation({
    mutationFn: (answer) => api(`/assessments/${id}/answers`, { method: 'POST', body: { text: answer, seq: data.messages.length } }),
    onMutate: (answer) => { setPending(answer); setText(''); setChoices([]) },
    onSuccess: (turn, answer) => {
      if (turn.kind === 'crisis') { client.setQueryData(key, (old) => ({ ...old, status: 'crisis' })); return }
      if (turn.saved) {
        client.setQueryData(key, (old) => ({
          ...old, ready: turn.ready, done: turn.done, red_flags: turn.red_flags,
          messages: [...old.messages, { role: 'user', content: answer }, { role: 'assistant', content: turn.reply }],
        }))
        setChoices(turn.quick_replies)
        setDistress(turn.distress)
        if (turn.kind !== 'emergency') say(turn.reply)
      } else { // the warning got through but the AI was busy, so the answer still has to be sent
        client.setQueryData(key, (old) => ({ ...old, red_flags: turn.red_flags }))
        setText(answer)
      }
      if (turn.kind === 'emergency') setWarning(true)
    },
    onError: (problem, answer) => { setText(answer); if (problem.status === 409 || !problem.status) refetch() },
    onSettled: () => setPending(''),
  })
  const dismiss = useMutation({
    mutationFn: () => api(`/assessments/${id}/dismiss-warning`, { method: 'POST' }),
    onSuccess: () => setWarning(false),
  })
  const finish = useMutation({
    mutationFn: () => api(`/assessments/${id}/finish`, { method: 'POST' }),
    onSuccess: (done) => {
      client.setQueryData(key, done)
      client.invalidateQueries({ queryKey: ['assessments'] })
      navigate(`/app/results/${id}`, { replace: true })
    },
  })

  const count = data?.messages.length
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [count, pending, choices, finish.isPending])
  useEffect(() => () => { hush(); clearTimeout(talkTimer.current) }, [])
  useEffect(() => () => stopListening?.(), [stopListening])

  if (error) return <div className="center-page"><ErrorNote error={error} retry={refetch} /><Link className="link" to="/app/check">Start a new check</Link></div>
  if (!data) return <Loading full />
  if (data.status === 'completed') return <Navigate to={`/app/results/${id}`} replace />
  if (data.status === 'crisis') return <Crisis />

  const answered = data.messages.filter((line) => line.role === 'user').length
  const busy = send.isPending || finish.isPending
  const sendFailed = send.error && ![409, 422].includes(send.error.status)
  const depth = data.done ? 'Every question answered' : data.ready ? 'Summary ready · sharper with every answer' : 'Getting the picture'
  const mood = warning || distress ? 'concerned' : busy ? 'thinking' : talking ? 'speaking' : text || stopListening ? 'listening' : answered ? 'idle' : 'greet'
  const status = { concerned: 'With you', thinking: 'Thinking', listening: 'Listening', speaking: 'Speaking' }[mood] || 'Ready when you are'

  const submit = (answer) => {
    const clean = answer.trim()
    if (!clean || busy) return
    stopListening?.()
    hush()
    send.mutate(clean)
  }
  // Keeps the answer box focused (and the phone keyboard up) when a button beside it is tapped:
  // otherwise the layout shifts back for a moment under the finger.
  const keepTyping = (e) => e.preventDefault()
  const toggleMic = () => {
    if (stopListening) return stopListening()
    hush()
    setMicError('')
    const before = text ? `${text.trim()} ` : ''
    const stop = listen({ onText: (heard) => setText((before + heard).slice(0, 2000)), onEnd: () => setStopListening(null), onError: setMicError })
    setStopListening(() => stop)
  }

  return (
    <div className="check-page">
      <h1 className="sr">Symptom check</h1>
      <aside className={`check-doctor ${mood}`}><p className="status label">{status}</p><Doctor mood={mood} /></aside>
      <section className="chat">
        <div className="chat-head">
          <div className="depth">
            <div className="progress" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={data.max_answers} aria-valuenow={answered} aria-valuetext={depth}>
              <i style={{ transform: `scaleX(${Math.min(1, answered / data.max_answers)})` }} />
            </div>
            <span className="small muted">{depth}</span>
          </div>
          {canSpeak && (
            <button className="icon-btn" aria-pressed={aloud} aria-label="Read replies aloud" title="Read replies aloud" onClick={() => {
              if (aloud) hush()
              remember('aloud', aloud ? null : '1')
              setAloud(!aloud)
            }}>{aloud ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>
          )}
        </div>
        <div className="lines">
          <ol aria-live="polite">
            {data.messages.map((line, i) => (
              <m.li key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
                className={`line ${line.role === 'user' ? 'you' : 'pulse'} ${i < data.messages.length - 1 || pending ? 'old' : ''}`}>{line.content}</m.li>
            ))}
            {pending && <li className="line you">{pending}</li>}
            {busy && <li className="line pulse">{finish.isPending ? <>Writing your summary <Dots label="Writing" /></> : <Dots label="Pulse is thinking" />}</li>}
          </ol>
          <div ref={end} style={{ height: '1rem' }} />
        </div>
        <div className="composer">
          <ErrorNote error={send.error?.status === 409 ? 'We’ve refreshed the conversation. Please check it and send again if needed.' : send.error}
            retry={sendFailed && !busy ? () => send.mutate(send.variables) : undefined} />
          <ErrorNote error={finish.error} retry={finish.error?.status === 409 ? undefined : () => finish.mutate()} />
          <ErrorNote error={micError} />
          {data.done ? (
            <div className="stack" style={{ '--gap': '.8rem' }}>
              <p className="note">That’s every question this free beta can ask. Pulse is made by two university students and runs on free AI, so each check has a limit. Your summary uses everything you’ve told us.</p>
              <button className="btn big block" disabled={busy} onClick={() => finish.mutate()}>{finish.isPending ? 'Writing your summary…' : 'Show my summary'}</button>
            </div>
          ) : (
            <>
              {choices.length > 0 && !text && (
                <Stagger key={choices.join('|')} className="chips" gap={0.05} delay={0.15}>
                  {choices.map((c) => <Item as="button" key={c} className="chip" disabled={busy} onMouseDown={keepTyping} onClick={() => submit(c)}>{c}</Item>)}
                </Stagger>
              )}
              {data.ready && (
                <m.div className="ready-note" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}>
                  <span><strong>Your summary is ready.</strong> Each extra answer makes it more accurate.</span>
                  <button className="btn quiet" disabled={busy} onMouseDown={keepTyping} onClick={() => finish.mutate()}>{finish.isPending ? 'Writing…' : 'See summary'}</button>
                </m.div>
              )}
              <form className="box" onSubmit={(e) => { e.preventDefault(); submit(text) }}>
                <label className="sr" htmlFor="answer">Your answer</label>
                <textarea id="answer" ref={input} rows={1} maxLength={2000} enterKeyHint="send" value={text} placeholder={stopListening ? 'Listening…' : 'Type your answer'}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(text) } }} />
                {canListen && <button type="button" className={`icon-btn ${stopListening ? 'live' : ''}`} aria-label={stopListening ? 'Stop listening' : 'Speak your answer'} onMouseDown={keepTyping} onClick={toggleMic}>{stopListening ? <Square size={17} /> : <Mic size={20} />}</button>}
                <button className="icon-btn send" aria-label="Send" disabled={busy || !text.trim()} onMouseDown={keepTyping}><ArrowUp size={21} /></button>
              </form>
            </>
          )}
          <p className="small muted">
            {answered >= data.early_answers && !data.ready &&<><button className="link" disabled={busy} onClick={() => finish.mutate()}>Skip to my summary</button> · </>}
            AI can be wrong. Emergency? <a className="link" href={`tel:${me.help.emergency}`}>Call {me.help.emergency}</a>
          </p>
        </div>
      </section>
      {warning && <Emergency flags={data.red_flags} help={me.help} busy={dismiss.isPending} error={dismiss.error} onContinue={() => dismiss.mutate()} />}
    </div>
  )
}
