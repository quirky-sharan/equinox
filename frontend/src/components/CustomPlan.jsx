import { useMutation } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { api } from '../lib/api'
import PlanView from './PlanView'
import { ErrorNote } from './ui'

/** A plan for a condition the reviewed library doesn't have, written by AI for the person's country and profile. */
export default function CustomPlan({ initial = '' }) {
  const [condition, setCondition] = useState(initial)
  const write = useMutation({ mutationFn: () => api('/plans/custom', { method: 'POST', body: { condition: condition.trim() } }) })
  return (
    <section className="stack" style={{ '--gap': '1.5rem' }}>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); if (condition.trim().length >= 3) write.mutate() }}>
        <h2 className="h3">Not listed?</h2>
        <p className="muted small">Type a condition you’ve been told you have. If our reviewed library has it, you’ll get that; otherwise AI writes a plan for your country and profile. Up to 3 AI plans a day.</p>
        <div className="row">
          <input className="input" style={{ flex: '1 1 16rem' }} maxLength={120} placeholder="e.g. eczema, hyperthyroidism, varicose veins" value={condition} onChange={(e) => setCondition(e.target.value)} aria-label="Condition" />
          <button className="btn" disabled={write.isPending || condition.trim().length < 3}><Sparkles size={18} aria-hidden /> {write.isPending ? 'Writing…' : 'Get my plan'}</button>
        </div>
        <ErrorNote error={write.error} retry={() => write.mutate()} />
      </form>
      {write.data && <PlanView plan={write.data} />}
    </section>
  )
}
