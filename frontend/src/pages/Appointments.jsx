import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus, Check, Navigation, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { VideoVisit } from '../components/CareAdvice'
import { Item, Stagger } from '../components/motion'
import { Confirm, Dialog, Dots, ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { OPEN, useAppointments } from '../lib/appointments'
import { openCalendar, visitFile, visitLink } from '../lib/calendar'
import { properName, tel, when } from '../lib/format'
import { clock, dateOf, longDate, upcoming, useVisits } from '../lib/routine'
import { useSession } from '../lib/session'

const STATUS = {
  calling: ['Calling the clinic', 'u-routine'], in_progress: ['Talking to the clinic', 'u-routine'], processing: ['Call finished, reading the result', 'u-routine'],
  confirmed: ['Booked', 'u-self_care'], not_confirmed: ['Not confirmed', 'u-soon'], no_answer: ['No answer', 'u-soon'], failed: ['Call failed', 'u-urgent'],
}

function Booking({ onPlaced }) {
  const { me } = useSession()
  const clinics = useQuery({ queryKey: ['clinics'], queryFn: () => api('/appointments/clinics') })
  const [form, setForm] = useState({ clinic_id: '', patient_name: properName(me.name), reason: '', preferred_times: '' })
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

const BLANK = { doctor: '', specialty: '', phone: '', address: '', date: '', time: '', note: '', assessment_id: null }

function VisitForm({ visit, change, onClose }) {
  const [form, setForm] = useState({ ...BLANK, ...visit })
  const field = (key) => ({ className: 'input', value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) })
  const submit = (e) => {
    e.preventDefault()
    const { id, ...body } = form
    delete body.status
    change.mutate({ to: id ? `/${id}` : '', method: id ? 'PUT' : 'POST', body }, { onSuccess: onClose })
  }
  return (
    <Dialog title={visit.id ? 'Change appointment' : 'Save an appointment'} onClose={onClose}>
      {!visit.id && <p className="muted">Booked by phone or online? Note it here, with an alarm if you like. {visit.phone && <>Not booked yet? <a className="link" href={tel(visit.phone)}>Call {visit.phone}</a>.</>}</p>}
      <form className="stack" onSubmit={submit}>
        <label className="field"><span>Doctor or clinic</span><input required maxLength={160} {...field('doctor')} /></label>
        <div className="form-grid" style={{ '--min': '10rem' }}>
          <label className="field"><span>Date</span><input type="date" required {...field('date')} /></label>
          <label className="field"><span>Time</span><input type="time" {...field('time')} /></label>
          <label className="field"><span>Kind of doctor</span><input maxLength={80} placeholder="Optional" {...field('specialty')} /></label>
          <label className="field"><span>Phone</span><input type="tel" maxLength={40} placeholder="Optional" {...field('phone')} /></label>
        </div>
        <label className="field"><span>Address</span><input maxLength={300} placeholder="Optional" {...field('address')} /></label>
        <label className="field"><span>Note</span><input maxLength={300} placeholder="Bring old reports" {...field('note')} /></label>
        <ErrorNote error={change.error} />
        <div className="row"><button className="btn" disabled={change.isPending}>{change.isPending ? 'Saving…' : 'Save'}</button><button type="button" className="btn quiet" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  )
}

function VisitCard({ visit: v, change, onEdit, onRemove }) {
  const old = v.status !== 'planned' || v.date < dateOf()
  const mark = (status) => change.mutate({ to: `/${v.id}/status`, body: { status } })
  return (
    <Item as="li" className="card stack" style={{ '--gap': '.8rem', alignContent: 'start' }}>
      <div className="row between" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <div><h3 className="h3">{longDate(v.date)}{v.time && `, ${clock(v.time)}`}</h3><p><strong>{v.doctor}</strong>{v.specialty && ` · ${v.specialty}`}</p></div>
        <span className="row" style={{ '--gap': 0, flexWrap: 'nowrap', margin: '-.4rem -.6rem 0 0' }}>
          <button className="icon-btn" aria-label={`Change appointment with ${v.doctor}`} onClick={onEdit}><Pencil size={17} /></button>
          <button className="icon-btn" aria-label={`Delete appointment with ${v.doctor}`} onClick={onRemove}><Trash2 size={17} /></button></span>
      </div>
      {v.address && <p className="small muted">{v.address}</p>}
      {v.note && <p className="small">{v.note}</p>}
      {v.assessment_id && <p className="small"><Link className="link" to={`/app/results/${v.assessment_id}?view=doctor`}>Report to bring along</Link></p>}
      {old ? <span className="pill">{{ done: 'Done', cancelled: 'Cancelled', planned: 'Past' }[v.status]}</span> : (
        <>
          <div className="row" style={{ '--gap': '.5rem' }}>
            {v.phone && <a className="btn small-btn" href={tel(v.phone)}><Phone size={16} aria-hidden /> Call</a>}
            <button className="btn quiet small-btn" onClick={() => openCalendar(visitFile(v), 'pulse-appointment')}><CalendarPlus size={16} aria-hidden /> Add alarm</button>
            {v.address && <a className="btn quiet small-btn" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${v.doctor}, ${v.address}`)}`}><Navigation size={16} aria-hidden /> Directions</a>}
            <button className="btn quiet small-btn" disabled={change.isPending} onClick={() => mark('done')}><Check size={16} aria-hidden /> Done</button>
          </div>
          <p className="small"><a className="link" href={visitLink(v)} target="_blank" rel="noreferrer">Google Calendar</a> · <button className="link" disabled={change.isPending} onClick={() => mark('cancelled')}>It was cancelled</button></p>
        </>
      )}
    </Item>
  )
}

export default function Appointments() {
  usePageTitle('Appointments')
  const { me } = useSession()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { data, error, refetch, isPending, change } = useVisits()
  const [editing, setEditing] = useState(state?.visit || null) // arrives filled in from Find care
  const [removing, setRemoving] = useState(null)
  const close = () => { setEditing(null); if (state) navigate('.', { replace: true, state: null }) }
  const edit = (v) => { change.reset(); setEditing(v) }
  const next = upcoming(data || [])
  const past = (data || []).filter((v) => !next.includes(v))
  const cards = (list) => <Stagger as="ul" className="columns wide">{list.map((v) => <VisitCard key={v.id} visit={v} change={change} onEdit={() => edit(v)} onRemove={() => { change.reset(); setRemoving(v) }} />)}</Stagger>
  return (
    <div className="page">
      <div className="row between">
        <div className="stack" style={{ '--gap': '.5rem' }}><h1 className="h1">Your <em>appointments</em></h1><p className="lead">Find a doctor, call them or book online, then keep the date here.</p></div>
        <div className="row"><Link className="btn" to="/app/care?kind=doctor">Find a doctor</Link><button className="btn quiet" onClick={() => edit({})}><Plus size={18} aria-hidden /> Add one I booked</button><VideoVisit /></div>
      </div>
      {isPending && <Loading />}
      <ErrorNote error={error} retry={refetch} />
      {!editing && !removing && <ErrorNote error={change.error} />}
      {data && (next.length ? cards(next) : <p className="muted">Nothing coming up.</p>)}
      {past.length > 0 && <section className="stack"><h2 className="h2">Earlier</h2>{cards(past)}</section>}
      {me.can_use_ai_calls && <AiCalls />}
      {editing && <VisitForm visit={editing} change={change} onClose={close} />}
      {removing && (
        <Confirm title="Delete this appointment?" action="Delete" busy={change.isPending} error={change.error} onClose={() => setRemoving(null)}
          onConfirm={() => change.mutate({ to: `/${removing.id}`, method: 'DELETE' }, { onSuccess: () => setRemoving(null) })}>
          This removes it from Pulse only. To cancel the visit itself, phone {removing.doctor}.
        </Confirm>
      )}
    </div>
  )
}

/** Calls an AI assistant makes for the accounts allowed to use it. */
function AiCalls() {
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
    <section className="stack" style={{ '--gap': '1.5rem' }}>
      {!data?.some((a) => OPEN.includes(a.status)) && <Booking onPlaced={(a) => change((old) => [a, ...old])} />}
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
      {data?.length === 0 && <p className="muted">No calls yet.</p>}
    </section>
  )
}
