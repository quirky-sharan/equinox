import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Item, Stagger } from '../components/motion'
import { Confirm, ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { day, URGENCY } from '../lib/format'

export default function History() {
  usePageTitle('History')
  const client = useQueryClient()
  const [removing, setRemoving] = useState(null)
  const { data, error, refetch, isPending } = useQuery({ queryKey: ['assessments'], queryFn: () => api('/assessments') })
  const remove = useMutation({
    mutationFn: (id) => api(`/assessments/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      client.setQueryData(['assessments'], (old) => old.filter((a) => a.id !== id))
      client.removeQueries({ queryKey: ['assessment', id] })
      setRemoving(null)
    },
  })
  const months = Object.entries(byMonth(data || []))
  return (
    <div className="page">
      <h1 className="h1">Your <em>history</em></h1>
      {isPending && <Loading />}
      <ErrorNote error={error} retry={refetch} />
      {data?.length === 0 && <div className="stack"><p className="lead">No finished checks yet.</p><Link className="btn" style={{ justifySelf: 'start' }} to="/app/check">Start a check</Link></div>}
      {months.map(([month, items]) => (
        <section key={month} className="stack" style={{ '--gap': '.6rem' }}>
          <h2 className="label">{month}</h2>
          <Stagger as="ul" className="list" gap={0.05}>
            {items.map((item) => (
              <Item as="li" key={item.id} className="entry">
                <Link className="main" to={`/app/results/${item.id}`}>
                  <span className="h3">{item.headline}</span>
                  <span className="small muted">{day(item.created_at)} · {item.possibilities.join(', ')}</span>
                  <span className={`pill u-${item.urgency}`}>{URGENCY[item.urgency].short}</span>
                </Link>
                <button className="icon-btn" aria-label={`Delete check from ${day(item.created_at)}`} onClick={() => { remove.reset(); setRemoving(item) }}><Trash2 size={18} /></button>
              </Item>
            ))}
          </Stagger>
        </section>
      ))}
      {removing && (
        <Confirm title="Delete this check?" action="Delete" busy={remove.isPending} error={remove.error} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing.id)}>
          “{removing.headline}” and its whole conversation will be deleted. This can’t be undone.
        </Confirm>
      )}
    </div>
  )
}

function byMonth(items) {
  const months = {}
  for (const item of items) {
    const month = new Date(item.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    ;(months[month] ??= []).push(item)
  }
  return months
}
