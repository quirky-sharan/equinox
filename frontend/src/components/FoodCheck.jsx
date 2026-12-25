import { useMutation } from '@tanstack/react-query'
import * as m from 'framer-motion/m'
import { ArrowUpRight, Search, Utensils } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { ErrorNote } from './ui'

const VERDICTS = {
  avoid: ['Avoid', 'Best kept off your plate.'],
  limit: ['Limit', 'Only now and then, in small amounts.'],
  small_portions: ['Small portions', 'Fine in normal, modest amounts.'],
  fine: ['Fine', 'Nothing special to worry about.'],
  good: ['Good for you', 'This one helps.'],
}

/**
 * "Can I eat this?": how good or bad one food is for a condition. The reviewed plan answers when it names the food;
 * otherwise AI does, with the person's profile (medicines, allergies) in mind.
 */
export default function FoodCheck({ planId = '', condition = '', medicines = [], title = 'Can I eat this?' }) {
  const [food, setFood] = useState('')
  const ask = useMutation({ mutationFn: (name) => api('/foods/check', { method: 'POST', body: { food: name, plan_id: planId, condition, medicines } }) })
  const submit = (e) => {
    e.preventDefault()
    if (food.trim().length >= 2) ask.mutate(food.trim())
  }
  const answer = ask.data
  return (
    <section className="card stack food-check" style={{ '--gap': '1rem' }} aria-labelledby="food-check-title">
      <div className="stack" style={{ '--gap': '.35rem' }}>
        <h2 className="h3 row" style={{ '--gap': '.55rem' }} id="food-check-title"><Utensils size={20} aria-hidden /> {title}</h2>
        <p className="muted small">Type any food or drink to see how good or bad it is{condition ? ` with ${condition.toLowerCase()}` : ' for you'}, taking your medicines and allergies into account.</p>
      </div>
      <form className="row" onSubmit={submit}>
        <label className="search" style={{ flex: '1 1 14rem' }}>
          <Search size={19} aria-hidden />
          <input className="input" maxLength={80} placeholder="e.g. mango, rice, coconut water, beer" value={food} onChange={(e) => setFood(e.target.value)} aria-label="Food or drink" />
        </label>
        <button className="btn" disabled={ask.isPending || food.trim().length < 2}>{ask.isPending ? 'Checking…' : 'Check'}</button>
      </form>
      <ErrorNote error={ask.error} retry={() => ask.mutate(ask.variables)} />
      {answer && !ask.isPending && (
        <m.div key={answer.food} className={`verdict-food v-${answer.verdict}`} role="status"
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          <div className="row between" style={{ '--gap': '.4rem 1rem' }}>
            <p className="h3">{answer.food.charAt(0).toUpperCase() + answer.food.slice(1)}</p>
            <span className={`pill v-${answer.verdict}`}>{VERDICTS[answer.verdict][0]}</span>
          </div>
          <p className="small muted">{VERDICTS[answer.verdict][1]}{answer.group && <> It counts as <strong>{answer.group.toLowerCase()}</strong>.</>}</p>
          <p>{answer.why}</p>
          {answer.amount && <p className="small"><strong>How much:</strong> {answer.amount}</p>}
          {answer.swaps.length > 0 && <p className="small"><strong>Try instead:</strong> {answer.swaps.join(', ')}</p>}
          {answer.watch.length > 0 && <ul className="ticks small">{answer.watch.map((w) => <li key={w}>{w}</li>)}</ul>}
          <p className="small muted row" style={{ '--gap': '.2rem 1rem' }}>
            {answer.reviewed
              ? <span>From our reviewed plan{answer.plan && <> for <Link className="link" to={`/app/diet/${answer.plan.id}`}>{answer.plan.title.toLowerCase()}</Link></>}.</span>
              : <span>Answered by AI. Check big changes with your doctor or a dietitian.</span>}
            {answer.sources.slice(0, 2).map((s) => <a key={s.url} className="link" href={s.url} target="_blank" rel="noreferrer">{s.publisher} <ArrowUpRight size={13} style={{ display: 'inline' }} aria-hidden /></a>)}
          </p>
        </m.div>
      )}
    </section>
  )
}
