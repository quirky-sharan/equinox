import { BellRing, CalendarPlus, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Item, Stagger } from '../components/motion'
import Today from '../components/Today'
import { Confirm, Dialog, ErrorNote, Loading, usePageTitle } from '../components/ui'
import { openCalendar, reminderLinks, remindersFile } from '../lib/calendar'
import { clock, dateOf, daysText, longDate, useReminders, WEEK } from '../lib/routine'

const EMPTY = { medicine: '', note: '', times: ['08:00'], days: [], starts_on: '', ends_on: '' }

function Editor({ reminder, change, onClose, onAdded }) {
  const [form, setForm] = useState(() => (reminder
    ? { medicine: reminder.medicine, note: reminder.note, times: reminder.times, days: reminder.days, starts_on: reminder.starts_on, ends_on: reminder.ends_on || '' }
    : { ...EMPTY, starts_on: dateOf() }))
  const set = (changes) => setForm((old) => ({ ...old, ...changes }))
  const toggle = (d) => set({ days: form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d] })
  const submit = (e) => {
    e.preventDefault()
    change.mutate({ to: reminder ? `/${reminder.id}` : '', method: reminder ? 'PUT' : 'POST', body: { ...form, ends_on: form.ends_on || null } }, {
      onSuccess: (list) => { onClose(); onAdded(reminder ? list.find((r) => r.id === reminder.id) : list.at(-1)) },
    })
  }
  return (
    <Dialog title={reminder ? 'Change reminder' : 'New reminder'} onClose={onClose}>
      <form className="stack" style={{ '--gap': '1.1rem' }} onSubmit={submit}>
        <label className="field"><span>Medicine</span><input className="input" required maxLength={80} placeholder="As written on the strip or box" value={form.medicine} onChange={(e) => set({ medicine: e.target.value })} /></label>
        <label className="field"><span>Note <span className="muted">(optional)</span></span><input className="input" maxLength={160} placeholder="1 tablet, after food" value={form.note} onChange={(e) => set({ note: e.target.value })} /></label>
        <fieldset className="field plain"><legend>Times</legend>
          <div className="row" style={{ '--gap': '.5rem' }}>
            {form.times.map((time, i) => (
              <span key={i} className="time-chip">
                <input type="time" required aria-label={`Time ${i + 1}`} value={time} onChange={(e) => set({ times: form.times.map((t, j) => (j === i ? e.target.value : t)) })} />
                {form.times.length > 1 && <button type="button" className="icon-btn" aria-label={`Remove time ${i + 1}`} onClick={() => set({ times: form.times.filter((_, j) => j !== i) })}><X size={15} /></button>}
              </span>
            ))}
            {form.times.length < 6 && <button type="button" className="chip" onClick={() => set({ times: [...form.times, form.times.length === 1 ? '20:00' : '14:00'] })}><Plus size={15} style={{ display: 'inline', verticalAlign: '-2px' }} aria-hidden /> Another time</button>}
          </div>
        </fieldset>
        <fieldset className="field plain"><legend>Days</legend>
          <div className="row" style={{ '--gap': '.4rem' }}>
            <button type="button" className="chip" aria-pressed={!form.days.length} onClick={() => set({ days: [] })}>Every day</button>
            {WEEK.map((name, d) => <button type="button" key={name} className="chip" aria-pressed={form.days.includes(d)} onClick={() => toggle(d)}>{name}</button>)}
          </div>
        </fieldset>
        <div className="form-grid">
          <label className="field"><span>From</span><input className="input" type="date" required value={form.starts_on} onChange={(e) => set({ starts_on: e.target.value })} /></label>
          <label className="field"><span>Until <span className="muted">(optional)</span></span><input className="input" type="date" min={form.starts_on} value={form.ends_on} onChange={(e) => set({ ends_on: e.target.value })} /></label>
        </div>
        <ErrorNote error={change.error} />
        <div className="row"><button className="btn" disabled={change.isPending}>{change.isPending ? 'Saving…' : 'Save reminder'}</button><button type="button" className="btn quiet" onClick={onClose}>Cancel</button></div>
        <p className="small muted">Enter it the way your doctor or pharmacist told you. Pulse doesn’t check doses.</p>
      </form>
    </Dialog>
  )
}

function Alarms({ reminders, onClose }) {
  const one = reminders.length === 1 ? reminders[0] : null
  return (
    <Dialog title="Put alarms on your phone" onClose={onClose}>
      <p className="muted">Your phone’s calendar will ring at {one ? one.times.map(clock).join(' and ') : 'each time'}, even when Pulse is closed.</p>
      <button className="btn" onClick={() => openCalendar(remindersFile(reminders), 'pulse-medicines')}><CalendarPlus size={19} aria-hidden /> Add to my calendar</button>
      <p className="small muted">iPhone: tap “Add all”. Android: open the downloaded file with your calendar app. Then check that your calendar app is allowed to send notifications.</p>
      <div className="stack" style={{ '--gap': '.4rem' }}>
        <p className="label">Or straight into Google Calendar</p>
        <ul className="row" style={{ '--gap': '.5rem' }}>
          {reminders.flatMap((r) => reminderLinks(r).map(({ time, url }) => <li key={r.id + time}><a className="chip link-chip" href={url} target="_blank" rel="noreferrer">{!one && `${r.medicine}, `}{clock(time)}</a></li>))}
        </ul>
      </div>
      <p className="small muted">If you change or delete a reminder here, change it in your calendar too.</p>
      <button className="link small" style={{ justifySelf: 'start' }} onClick={onClose}>Done</button>
    </Dialog>
  )
}

export default function Reminders() {
  usePageTitle('Medicine reminders')
  const { data, error, refetch, isPending, change } = useReminders()
  const [editing, setEditing] = useState(null) // 'new' or a reminder
  const [removing, setRemoving] = useState(null)
  const [alarms, setAlarms] = useState(null)
  const start = (what) => { change.reset(); setEditing(what) }
  return (
    <div className="page">
      <div className="row between">
        <div className="stack" style={{ '--gap': '.5rem' }}><h1 className="h1">Medicine <em>reminders</em></h1><p className="lead">Write down what you take and when. Tick it off here, and let your phone ring for it.</p></div>
        {data?.length > 0 && <button className="btn" onClick={() => start('new')}><Plus size={19} aria-hidden /> Add a medicine</button>}
      </div>
      {isPending && <Loading />}
      <ErrorNote error={error} retry={refetch} />
      {!editing && !removing && <ErrorNote error={change.error} />}
      {data?.length === 0 && (
        <section className="card stack empty"><BellRing size={28} aria-hidden /><h2 className="h3">No reminders yet</h2><p className="muted">Add the first medicine you want to remember.</p>
          <button className="btn" style={{ justifySelf: 'start' }} onClick={() => start('new')}><Plus size={19} aria-hidden /> Add a medicine</button></section>
      )}
      {data?.length > 0 && (
        <>
          <section className="card stack"><h2 className="h2">Today</h2><Today reminders={data} busy={change.isPending} onTick={(d, taken) => change.mutate({ to: `/${d.id}/doses`, body: { date: d.date, time: d.time, taken } })} /></section>
          <section className="stack">
            <div className="row between"><h2 className="h2">Your medicines</h2><button className="btn quiet" onClick={() => setAlarms(data)}><CalendarPlus size={18} aria-hidden /> Alarms for all</button></div>
            <Stagger as="ul" className="columns">
              {data.map((r) => (
                <Item as="li" key={r.id} className="card stack" style={{ '--gap': '.5rem', alignContent: 'start' }}>
                  <div className="row between" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><h3 className="h3">{r.medicine}</h3>
                    <span className="row" style={{ '--gap': 0, flexWrap: 'nowrap', margin: '-.5rem -.6rem 0 0' }}>
                      <button className="icon-btn" aria-label={`Change ${r.medicine}`} onClick={() => start(r)}><Pencil size={17} /></button>
                      <button className="icon-btn" aria-label={`Delete ${r.medicine}`} onClick={() => { change.reset(); setRemoving(r) }}><Trash2 size={17} /></button></span></div>
                  {r.note && <p>{r.note}</p>}
                  <p className="muted small">{r.times.map(clock).join(', ')} · {daysText(r.days)}{r.ends_on && ` · until ${longDate(r.ends_on)}`}</p>
                  <button className="link small" style={{ justifySelf: 'start' }} onClick={() => setAlarms([r])}>Set alarms on my phone</button>
                </Item>
              ))}
            </Stagger>
          </section>
        </>
      )}
      <p className="small muted">These are your own notes, not medical advice. Missed a dose? Don’t take a double one; check the leaflet or ask your pharmacist.</p>
      {editing && <Editor reminder={editing === 'new' ? null : editing} change={change} onClose={() => setEditing(null)} onAdded={(r) => setAlarms([r])} />}
      {alarms && !editing && <Alarms reminders={alarms} onClose={() => setAlarms(null)} />}
      {removing && (
        <Confirm title={`Delete ${removing.medicine}?`} action="Delete" busy={change.isPending} error={change.error} onClose={() => setRemoving(null)}
          onConfirm={() => change.mutate({ to: `/${removing.id}`, method: 'DELETE' }, { onSuccess: () => setRemoving(null) })}>
          The reminder and its ticks will be deleted. If you added alarms to your calendar, delete them there too.
        </Confirm>
      )}
    </div>
  )
}
