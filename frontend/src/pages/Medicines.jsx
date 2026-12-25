import { useMutation } from '@tanstack/react-query'
import * as m from 'framer-motion/m'
import { Pill, Plus, Salad, X } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import FoodCheck from '../components/FoodCheck'
import PlanView from '../components/PlanView'
import { ErrorNote, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { useSession } from '../lib/session'

const MAX = 8
const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1)
const split = (text) => (text || '').split(/[,;\n]+/).map((s) => s.trim()).filter((s) => s.length >= 2).slice(0, MAX)

function MedicineCard({ medicine }) {
  if (!medicine.recognised) {
    return (
      <section className="card stack">
        <h3 className="h3">{medicine.given}</h3>
        <p className="muted">We don’t recognise this one. Check the spelling on the strip or box, or ask your pharmacist.</p>
      </section>
    )
  }
  return (
    <section className="card stack medicine">
      <header className="stack" style={{ '--gap': '.25rem' }}>
        <h3 className="h3 row" style={{ '--gap': '.55rem' }}><Pill size={20} aria-hidden /> {medicine.name}</h3>
        {medicine.what_for && <p className="muted small">{medicine.what_for}</p>}
      </header>
      {medicine.side_effects.length > 0 && (
        <div className="stack" style={{ '--gap': '.6rem' }}>
          <p className="label">You might notice</p>
          <ul className="effects">
            {medicine.side_effects.map((s) => (
              <li key={s.effect}>
                <p className="row between" style={{ '--gap': '.3rem .8rem' }}><strong>{cap(s.effect)}</strong>
                  <span className={`pill ${s.how_common === 'common' ? 'common' : ''}`}>{s.how_common === 'common' ? 'Common' : 'Less common'}</span></p>
                <p className="small"><span className="muted">What helps:</span> {cap(s.what_helps)}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {medicine.food_and_drink.length > 0 && (
        <div className="stack" style={{ '--gap': '.4rem' }}>
          <p className="label">With food and drink</p>
          <ul className="ticks small">{medicine.food_and_drink.map((f) => <li key={f}>{cap(f)}</li>)}</ul>
        </div>
      )}
      {medicine.call_doctor.length > 0 && (
        <div className="call-doctor stack" style={{ '--gap': '.4rem' }}>
          <p className="label">Call your doctor if</p>
          <ul className="ticks small">{medicine.call_doctor.map((c) => <li key={c}>{cap(c)}</li>)}</ul>
        </div>
      )}
    </section>
  )
}

/**
 * For people a doctor has already diagnosed: what their medicines may do and what eases it, what to eat and avoid,
 * and "can I eat this?". Starts from the profile, and never changes a treatment.
 */
export default function Medicines() {
  usePageTitle('Your diagnosis and medicines')
  const { me } = useSession()
  const [params] = useSearchParams()
  const [condition, setCondition] = useState(params.get('condition') || split(me.profile.conditions)[0] || '')
  const [list, setList] = useState(() => split(me.profile.medications))
  const [typed, setTyped] = useState('')
  const guide = useMutation({ mutationFn: (body) => api('/medicines/guide', { method: 'POST', body }) })
  const plan = useMutation({ mutationFn: (name) => api('/plans/custom', { method: 'POST', body: { condition: name } }) })
  const [asked, setAsked] = useState(null)

  const add = () => {
    const more = split(typed).filter((name) => !list.some((have) => have.toLowerCase() === name.toLowerCase()))
    setList((old) => [...old, ...more].slice(0, MAX))
    setTyped('')
  }
  const pending = split(typed)
  const medicines = [...list, ...pending.filter((p) => !list.includes(p))].slice(0, MAX)
  const name = condition.trim()
  const submit = (e) => {
    e.preventDefault()
    if (typed.trim()) add()
    if (medicines.length) guide.mutate({ medicines, condition: name })
    else guide.reset()
    if (name.length >= 3) plan.mutate(name)
    else plan.reset()
    setAsked({ condition: name, medicines })
  }

  return (
    <div className="page">
      <header className="stack" style={{ '--gap': '.9rem' }}>
        <h1 className="h1">Already diagnosed? Know your <em>medicines and food</em></h1>
        <p className="lead">Add what your doctor said and the medicines you were given. See the side effects people often notice and what helps with each, what to eat and avoid, and whether a food is good for you.</p>
      </header>

      <form className="card stack" style={{ '--gap': '1.25rem' }} onSubmit={submit}>
        <label className="field">
          <span>What did your doctor say you have? <span className="muted">(optional)</span></span>
          <input className="input" maxLength={120} placeholder="e.g. type 2 diabetes, typhoid, high blood pressure" value={condition} onChange={(e) => setCondition(e.target.value)} />
        </label>
        <div className="stack" style={{ '--gap': '.6rem' }}>
          <label className="field" htmlFor="medicine-input"><span>Medicines you’ve been given <span className="muted">(up to {MAX})</span></span></label>
          {list.length > 0 && (
            <ul className="row chips" aria-label="Your medicines">
              {list.map((med) => (
                <li key={med} className="chip on">{med}
                  <button type="button" className="icon-btn" aria-label={`Remove ${med}`} onClick={() => setList((old) => old.filter((x) => x !== med))}><X size={15} /></button></li>
              ))}
            </ul>
          )}
          <div className="row">
            <input id="medicine-input" className="input" style={{ flex: '1 1 14rem' }} maxLength={80} disabled={list.length >= MAX}
              placeholder={list.length ? 'Add another' : 'Name on the strip, e.g. metformin, Dolo 650'} value={typed}
              onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && typed.trim()) { e.preventDefault(); add() } }} />
            <button type="button" className="btn quiet" disabled={!typed.trim() || list.length >= MAX} onClick={add}><Plus size={18} aria-hidden /> Add</button>
          </div>
        </div>
        <button className="btn" style={{ justifySelf: 'start' }} disabled={guide.isPending || plan.isPending || (!medicines.length && name.length < 3)}>
          {guide.isPending || plan.isPending ? 'Looking it up…' : 'Show me what to expect'}
        </button>
        <p className="small muted">Never stop, skip or change a medicine on your own. If a side effect bothers you, tell your doctor or pharmacist: there is often an easy fix.</p>
      </form>

      {asked && (
        <m.div className="stack" style={{ '--gap': 'clamp(1.5rem, 3vw, 2.4rem)' }} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          {asked.medicines.length > 0 && (
            <section className="stack" aria-labelledby="meds-title">
              <h2 className="h2" id="meds-title">Your <em>medicines</em></h2>
              <ErrorNote error={guide.error} retry={() => guide.mutate(guide.variables)} />
              {guide.isPending && <p className="muted">Reading up on {asked.medicines.join(', ')}…</p>}
              {guide.data && (
                <>
                  <div className="columns wide">{guide.data.medicines.map((med) => <MedicineCard key={med.given} medicine={med} />)}</div>
                  {guide.data.together.length > 0 && (
                    <section className="card stack"><h3 className="h3">Taken together</h3><ul className="ticks">{guide.data.together.map((t) => <li key={t}>{cap(t)}</li>)}</ul></section>
                  )}
                  <p className="small muted">Written by AI from standard medicine information, not your prescription. Most side effects are mild and settle in the first weeks. Your pharmacist can answer questions about your exact medicines for free.</p>
                </>
              )}
            </section>
          )}

          <FoodCheck condition={asked.condition} planId={plan.data?.id || ''} medicines={asked.medicines} />

          {asked.condition.length >= 3 && (
            <section className="stack" aria-labelledby="eat-title">
              <h2 className="h2 row" style={{ '--gap': '.6rem' }} id="eat-title"><Salad aria-hidden /> What to <em>eat and avoid</em></h2>
              <ErrorNote error={plan.error} retry={() => plan.mutate(plan.variables)} />
              {plan.isPending && <p className="muted">Finding the plan for {asked.condition}…</p>}
              {plan.data && <div className="card plan-card"><PlanView plan={plan.data} heading="h3" /></div>}
            </section>
          )}
        </m.div>
      )}
    </div>
  )
}
