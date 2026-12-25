import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import FoodCheck from './FoodCheck'
import PlanView from './PlanView'
import { ErrorNote, Loading } from './ui'

// eslint-disable-next-line react-refresh/only-export-components
export const usePlanFor = (id) => useQuery({ queryKey: ['assessment-plan', id], queryFn: () => api(`/assessments/${id}/plan`), staleTime: Infinity, refetchOnWindowFocus: false })

/** The food and lifestyle plan for a finished check: from the reviewed library, or written by AI on request. */
export default function ResultPlan({ id }) {
  const client = useQueryClient()
  const { data, error, refetch, isPending } = usePlanFor(id)
  const write = useMutation({
    mutationFn: () => api(`/assessments/${id}/plan`, { method: 'POST' }),
    onSuccess: (found) => client.setQueryData(['assessment-plan', id], found),
  })
  if (isPending) return <Loading />
  if (error) return <ErrorNote error={error} retry={refetch} />
  const plan = data.plan || data.ai_plan
  return (
    <section className="stack no-print" style={{ '--gap': '1.25rem' }} aria-labelledby="plan-title">
      <div className="stack" style={{ '--gap': '.5rem' }}>
        <h2 className="h2" id="plan-title">Food and <em>daily life</em></h2>
        <p className="muted">{plan ? `What to eat, what to avoid and habits that help if this turns out to be ${plan.title.toLowerCase()}. Confirm what's going on with a doctor first.`
          : 'Our reviewed library has no diet and lifestyle plan that fits this result yet.'}</p>
      </div>
      {plan && <FoodCheck planId={plan.id || ''} condition={plan.title} />}
      {plan && <div className="card plan-card"><PlanView plan={plan} heading="h3" /></div>}
      {!plan && data.can_write && (
        <div className="card stack">
          <p>Want detailed foods to avoid and eat, with a daily routine and habits, for <strong>this result</strong>? AI can write one for your country and profile.</p>
          <ErrorNote error={write.error} retry={() => write.mutate()} />
          <button className="btn" style={{ justifySelf: 'start' }} disabled={write.isPending} onClick={() => write.mutate()}>
            <Sparkles size={18} aria-hidden /> {write.isPending ? 'Writing your plan…' : 'Write my food and lifestyle plan'}
          </button>
        </div>
      )}
      {data.more.length > 0 && (
        <p className="row" style={{ '--gap': '.4rem 1rem' }}>
          <span className="muted">Also for you:</span>
          {data.more.map((m) => <Link key={m.id} className="link" to={`/app/diet/${m.id}`}>{m.title}</Link>)}
        </p>
      )}
      <Link className="link row" style={{ '--gap': '.4rem' }} to="/app/diet">Browse diet and lifestyle by condition <ArrowRight size={17} aria-hidden /></Link>
    </section>
  )
}
