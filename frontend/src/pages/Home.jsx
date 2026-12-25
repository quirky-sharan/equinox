import { useQuery } from '@tanstack/react-query'
import * as m from 'framer-motion/m'
import { ArrowRight, MapPin, NotebookText, Pill, Salad } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Item, Stagger } from '../components/motion'
import SiteFooter from '../components/SiteFooter'
import { ErrorNote, Loading, usePageTitle } from '../components/ui'
import Doctor from '../doctor/Doctor'
import { api } from '../lib/api'
import { day, URGENCY } from '../lib/format'
import { profileProgress } from '../lib/profile'
import { useSession } from '../lib/session'

const greeting = () => {
  const hour = new Date().getHours()
  return hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

export default function Home() {
  usePageTitle('Home')
  const { me } = useSession()
  const history = useQuery({ queryKey: ['assessments'], queryFn: () => api('/assessments') })
  const { done, total } = profileProgress(me.profile)
  return (
    <>
      <div className="page">
        <m.section className="hello" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}>
          <div>
            <h1 className="h1">{greeting()}, <em>{me.name.split(' ')[0]}</em></h1>
            <p>Tell me what’s bothering you. It usually takes about three minutes.</p>
            <Link className="btn big" to="/app/check">Start a check <ArrowRight size={20} aria-hidden /></Link>
          </div>
          <Doctor mood="greet" />
        </m.section>
        {done < total && (
          <section className="knows">
            <div>
              <h2 className="h2">Pulse helps more when it <em>knows your history</em></h2>
              <p>With your medicines, allergies and past conditions it asks better questions and spots risky combinations. It takes about a minute and it’s your choice.</p>
            </div>
            <div className="stack">
              <p className="label" id="knows-label">{done} of {total} details added</p>
              <div className="progress" role="progressbar" aria-labelledby="knows-label" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ transform: `scaleX(${done / total})` }} /></div>
              <Link className="btn" to="/app/profile">{done ? 'Finish my profile' : 'Complete my profile'}</Link>
            </div>
          </section>
        )}
        <Stagger className="tiles home-tiles" inView delay={0.1}>
          <Item className="tile-wrap"><Link className="card tile" to="/app/care"><MapPin aria-hidden /><h2 className="h3">Find care nearby</h2>
            <p className="muted small">Hospitals, clinics and pharmacies, with phone numbers when we have them.</p></Link></Item>
          <Item className="tile-wrap"><Link className="card tile" to="/app/diet"><Salad aria-hidden /><h2 className="h3">Diet and lifestyle</h2>
            <p className="muted small">What to eat, what to avoid and daily habits for 31 conditions, with foods from your country.</p></Link></Item>
          <Item className="tile-wrap"><Link className="card tile" to="/app/medicines"><Pill aria-hidden /><h2 className="h3">Already diagnosed?</h2>
            <p className="muted small">Add your medicines to see side effects and what helps, what to eat, and “can I eat this?”.</p></Link></Item>
          <Item className="tile-wrap"><Link className="card tile" to="/app/history"><NotebookText aria-hidden /><h2 className="h3">Take it to your doctor</h2>
            <p className="muted small">Every finished check has a page you can print or save.</p></Link></Item>
        </Stagger>
        <section className="stack">
          <h2 className="h2">Recent checks</h2>
          {history.isPending && <Loading />}
          <ErrorNote error={history.error} retry={history.refetch} />
          {history.data?.length === 0 && <p className="muted">Nothing yet. Your finished checks will show up here, visible only to you.</p>}
          {history.data?.length > 0 && (
            <Stagger as="ul" className="list">
              {history.data.slice(0, 3).map((item) => (
                <Item as="li" key={item.id} className="entry">
                  <Link className="main" to={`/app/results/${item.id}`}><span className="h3">{item.headline}</span><span className="small muted">{day(item.created_at)}</span></Link>
                  <span className={`pill u-${item.urgency}`}>{URGENCY[item.urgency].short}</span>
                </Item>
              ))}
            </Stagger>
          )}
        </section>
      </div>
      <SiteFooter />
    </>
  )
}
