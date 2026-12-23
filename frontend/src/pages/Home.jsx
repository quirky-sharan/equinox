import { useQuery } from '@tanstack/react-query'
import { ArrowRight, MapPin, NotebookText, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorNote, Loading, usePageTitle } from '../components/ui'
import Doctor from '../doctor/Doctor'
import { api } from '../lib/api'
import { day, URGENCY } from '../lib/format'
import { useSession } from '../lib/session'

const greeting = () => {
  const hour = new Date().getHours()
  return hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

export default function Home() {
  usePageTitle('Home')
  const { me } = useSession()
  const history = useQuery({ queryKey: ['assessments'], queryFn: () => api('/assessments') })
  const filled = Object.values(me.profile).some(Boolean)
  return (
    <div className="page">
      <section className="hello">
        <div>
          <h1 className="h1">{greeting()}, <em>{me.name.split(' ')[0]}</em></h1>
          <p>Tell me what’s bothering you. It usually takes about three minutes.</p>
          <Link className="btn big" to="/app/check">Start a check <ArrowRight size={20} aria-hidden /></Link>
        </div>
        <Doctor mood="greet" />
      </section>
      <div className="tiles">
        {!filled && (
          <Link className="card tile" to="/app/profile"><UserRound aria-hidden /><h2 className="h3">Add your health details</h2>
            <p className="muted small">Allergies, medicines and conditions make every check safer.</p></Link>
        )}
        <Link className="card tile" to="/app/care"><MapPin aria-hidden /><h2 className="h3">Find care nearby</h2>
          <p className="muted small">Hospitals, clinics and pharmacies, with phone numbers when we have them.</p></Link>
        <Link className="card tile" to="/app/history"><NotebookText aria-hidden /><h2 className="h3">Take it to your doctor</h2>
          <p className="muted small">Every finished check has a page you can print or save.</p></Link>
      </div>
      <section className="stack">
        <h2 className="h2">Recent checks</h2>
        {history.isPending && <Loading />}
        <ErrorNote error={history.error} retry={history.refetch} />
        {history.data?.length === 0 && <p className="muted">Nothing yet. Your finished checks will show up here, visible only to you.</p>}
        {history.data?.length > 0 && (
          <ul className="list">
            {history.data.slice(0, 3).map((item) => (
              <li key={item.id} className="entry">
                <Link className="main" to={`/app/results/${item.id}`}><span className="h3">{item.headline}</span><span className="small muted">{day(item.created_at)}</span></Link>
                <span className={`pill u-${item.urgency}`}>{URGENCY[item.urgency].short}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
