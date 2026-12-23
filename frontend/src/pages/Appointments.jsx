import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Phone, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Dots, ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { OPEN, useAppointments } from '../lib/appointments'
import { tel, when } from '../lib/format'
import { useSession } from '../lib/session'

const STATUS = {
  calling: ['Calling the clinic', 'u-routine'], in_progress: ['Talking to the clinic', 'u-routine'], processing: ['Call finished, reading the result', 'u-routine'],
  confirmed: ['Booked', 'u-self_care'], not_confirmed: ['Not confirmed', 'u-soon'], no_answer: ['No answer', 'u-soon'], failed: ['Call failed', 'u-urgent'],
}

function Booking({ onPlaced }) {
  const { me } = useSession()
  const clinics = useQuery({ queryKey: ['clinics'], queryFn: () => api('/appointments/clinics') })
  const [form, setForm] = useState({ clinic_id: '', patient_name: me.name, reason: '', preferred_times: '' })
  const [consent, setConsent] = useState(false)
  const call = useMutation({
    mutationFn: () => api('/appointments/calls', { method: 'POST', body: { ...form, clinic_id: form.clinic_id || clinics.data[0].id, consent } }),
    onSuccess: (placed) => { setConsent(false); onPlaced(placed) },
  })
  const field = (key) => ({ className: 'input', value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) })
  if (clinics.isPending) return <Loading />
  if (clinics.error) return <ErrorNote error={clinics.error} retry={clinics.refetch} />
  return (
    <form className="card stack" onSubmit={(e) => { e.preventDefault(); call.mutate() }}>
      <h2 className="h2">Ask Pulse to call</h2>
      <div className="form-grid" style={{ '--min': '19rem' }}>
        <label className="field"><span>Clinic</span><select {...field('clinic_id')}>{clinics.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field"><span>Name for the booking</span><input required maxLength={100} {...field('patient_name')} /></label>
        <label className="field"><span>Reason (optional)</span><input maxLength={300} placeholder="Repeated headaches" {...field('reason')} /></label>
        <label className="field"><span>Times that suit you</span><input maxLength={200} placeholder="Weekday mornings" {...field('preferred_times')} /></label>
      </div>
      <label className="check"><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>Call the clinic with an AI assistant and share the details above. I’ll confirm the booking with the clinic myself.</span></label>
      <ErrorNote error={call.error} />
      <button className="btn" style={{ justifySelf: 'start' }} disabled={call.isPending}><Phone size={18} aria-hidden /> {call.isPending ? 'Starting the call…' : 'Call now'}</button>
    </form>
  )
}

export default function Appointments() {
  usePageTitle('Bookings')
  const { me } = useSession()
  const client = useQueryClient()
  const { data, error, refetch } = useAppointments()
  const change = (update) => client.setQueryData(['appointments'], (old) => update(old || []))
  const remove = useMutation({
    mutationFn: (id) => api(`/appointments/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => change((old) => old.filter((a) => a.id !== id)),
  })

  // Opening this page is what marks a result as seen.
  const unseen = (data || []).filter((a) => !a.seen && !OPEN.includes(a.status)).map((a) => a.id).join()
  useEffect(() => {
    if (!unseen) return
    const ids = unseen.split(',')
    Promise.all(ids.map((id) => api(`/appointments/${id}/seen`, { method: 'POST' })))
      .then(() => client.setQueryData(['appointments'], (old) => old?.map((a) => (ids.includes(a.id) ? { ...a, seen: true } : a))))
      .catch(() => {}) // tried again next visit
  }, [unseen, client])

  return (
    <div className="page">
      <h1 className="h1">Your <em>bookings</em></h1>
      {me.can_use_ai_calls
        ? !data?.some((a) => OPEN.includes(a.status)) && <Booking onPlaced={(a) => change((old) => [a, ...old])} />
        : <p className="lead">AI booking calls aren’t available for your account. <Link className="link" to="/app/care">Find a clinic near you</Link> and phone them directly.</p>}
      <ErrorNote error={error || remove.error} retry={error ? refetch : undefined} />
      {data?.map((a) => {
        const [label, tint] = STATUS[a.status]
        const open = OPEN.includes(a.status)
        return (
          <article key={a.id} className="card stack" aria-live="polite">
            <div className="row between">
              <span className={`pill ${tint}`}>{label} {open && <Dots label={label} />}</span>
              {!open && <button className="icon-btn" aria-label={`Delete booking with ${a.clinic_name}`} disabled={remove.isPending} onClick={() => remove.mutate(a.id)}><Trash2 size={18} /></button>}
            </div>
            <div>
              <h2 className="h2">{a.status === 'confirmed' ? <>{a.date_text}, <em>{a.time_text}</em></> : a.clinic_name}</h2>
              <p className="muted">{a.status === 'confirmed' && `${a.clinic_name} · `}For {a.patient_name} · called {when(a.created_at)}</p>
            </div>
            {open ? <p>You can leave this page. We’ll tell you how it went.</p> : <p>{a.summary}</p>}
            {a.notes && <p><strong>Good to know:</strong> {a.notes}</p>}
            {!open && <a className="btn quiet" style={{ justifySelf: 'start' }} href={tel(a.clinic_phone)}><Phone size={18} aria-hidden /> {a.status === 'confirmed' ? 'Confirm with the clinic' : 'Phone the clinic yourself'}</a>}
            {a.transcript && <details><summary className="link small">Read the call</summary><p className="small" style={{ whiteSpace: 'pre-wrap', marginTop: '.8rem' }}>{a.transcript}</p></details>}
          </article>
        )
      })}
      {data?.length === 0 && me.can_use_ai_calls && <p className="muted">No calls yet.</p>}
    </div>
  )
}
