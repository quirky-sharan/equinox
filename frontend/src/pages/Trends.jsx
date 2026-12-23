import { useQuery } from '@tanstack/react-query'
import { ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'

export default function Trends() {
  usePageTitle('Trends')
  const { data, error, refetch, isPending } = useQuery({ queryKey: ['trends'], queryFn: () => api('/trends') })
  const most = data?.topics[0]?.people
  return (
    <div className="page narrow">
      <div className="stack">
        <h1 className="h1">What people <em>ask about</em></h1>
        <p className="lead">Topics from the last 90 days, counted only from people who chose to help improve Pulse. A topic appears once at least five people share it.</p>
      </div>
      {isPending && <Loading />}
      <ErrorNote error={error} retry={refetch} />
      {data?.topics.length === 0 && <p className="card">Not enough people yet to show anything without risking someone’s privacy.</p>}
      {data?.topics.length > 0 && (
        <ol className="stack" style={{ '--gap': '1.3rem' }}>
          {data.topics.map((t) => <li key={t.topic} className="bar"><span className="row between"><span>{t.topic}</span><strong>{t.people} people</strong></span><i style={{ width: `${(t.people / most) * 100}%` }} /></li>)}
        </ol>
      )}
      <p className="small muted">This shows who uses Pulse, not how common an illness is.</p>
    </div>
  )
}
