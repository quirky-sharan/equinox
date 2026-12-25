import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Pill, Printer, Search } from 'lucide-react'
import { Suspense, lazy, useMemo, useState, useSyncExternalStore } from 'react'
import { Link, useParams } from 'react-router-dom'
import PlanView from '../components/PlanView'
import SiteFooter from '../components/SiteFooter'
import { ErrorNote, Loading, SiteHeader, usePageTitle } from '../components/ui'
import { COUNTRIES } from '../lib/countries'
import { publicApi } from '../lib/http'

const CustomPlan = lazy(() => import('../components/CustomPlan'))
const FoodCheck = lazy(() => import('../components/FoodCheck'))
const noChange = () => () => {}

function CountryPicker({ value, onChange }) {
  // Country names come from the browser's own locale data, which differs from the build machine's: list them once live.
  const live = useSyncExternalStore(noChange, () => true, () => false)
  return (
    <label className="row no-print" style={{ '--gap': '.5rem' }}>
      <span>Country:</span>
      <select className="input slim" value={value || ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">Anywhere</option>
        {live && COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
      </select>
    </label>
  )
}

function Library({ base, inApp }) {
  usePageTitle('Diet and lifestyle by condition')
  const [query, setQuery] = useState('')
  const { data, error, refetch } = useQuery({ queryKey: ['plans'], queryFn: () => publicApi('/plans'), staleTime: Infinity })
  const groups = useMemo(() => {
    const words = query.toLowerCase().trim()
    const shown = (data?.plans || []).filter((p) => !words || [p.title, ...p.aka].join(' ').toLowerCase().includes(words))
    const byCategory = {}
    for (const plan of shown) (byCategory[plan.category] ||= []).push(plan)
    return Object.entries(byCategory)
  }, [data, query])
  return (
    <div className="stack" style={{ '--gap': '2rem' }}>
      <header className="stack" style={{ '--gap': '.9rem' }}>
        <h1 className="h1">What to eat, what to avoid, <em>how to live</em> with it</h1>
        <p className="lead">Pick a condition for everyday foods to avoid (with how harmful each is), foods that help, a daily routine and the habits that make a difference, with foods named for where you live. Based on WHO, NHS, NIH and national guidelines.</p>
        <label className="search">
          <Search size={19} aria-hidden />
          <input className="input" type="search" placeholder="Search, e.g. kidney stones, sugar, BP, acidity" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search conditions" />
        </label>
      </header>
      {!data && !error && <Loading />}
      <ErrorNote error={error} retry={refetch} />
      {groups.map(([category, items]) => (
        <section key={category} className="stack" style={{ '--gap': '.8rem' }}>
          <h2 className="label">{category}</h2>
          <div className="tiles">
            {items.map((p) => (
              <Link key={p.id} className="card tile" to={`${base}/${p.id}`}>
                <h3 className="h3">{p.title}</h3>
                <p className="small muted">{p.intro}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {data && groups.length === 0 && <p className="muted">Nothing in our reviewed library matches “{query}”.</p>}
      {inApp ? (
        <Suspense fallback={<Loading />}><CustomPlan initial={groups.length === 0 ? query : ''} /></Suspense>
      ) : (
        <section className="card stack">
          <h2 className="h3">Not listed, or want it matched to your profile?</h2>
          <p className="muted">Sign in to get a plan for any condition, and to see one with every symptom check.</p>
          <Link className="btn" style={{ justifySelf: 'start' }} to="/sign-in?next=/app/diet">Sign in <ArrowRight size={19} aria-hidden /></Link>
        </section>
      )}
    </div>
  )
}

function Detail({ id, base, home, inApp }) {
  const [country, setCountry] = useState(home || '')
  const { data, error, refetch } = useQuery({
    queryKey: ['plan', id, country], queryFn: () => publicApi(`/plans/${id}?country=${country}`), staleTime: Infinity,
    placeholderData: (previous) => (previous?.id === id ? previous : undefined),
  })
  usePageTitle(data ? `${data.title}: diet and lifestyle` : 'Diet and lifestyle')
  return (
    <div className="stack" style={{ '--gap': '1.5rem' }}>
      <div className="row between no-print">
        <Link className="link row" style={{ '--gap': '.4rem' }} to={base}><ArrowLeft size={18} aria-hidden /> All conditions</Link>
        <button className="btn quiet" onClick={() => window.print()}><Printer size={19} aria-hidden /> Print or save as PDF</button>
      </div>
      {!data && !error && <Loading />}
      <ErrorNote error={error} retry={refetch} />
      {data && (
        <PlanView plan={data} heading="h1">
          <CountryPicker value={country || data.country} onChange={setCountry} />
        </PlanView>
      )}
      {data && inApp && (
        <div className="stack no-print">
          <Suspense fallback={<Loading />}><FoodCheck planId={data.id} condition={data.title} /></Suspense>
          <Link className="link row" style={{ '--gap': '.4rem' }} to={`/app/medicines?condition=${encodeURIComponent(data.title)}`}><Pill size={17} aria-hidden /> Taking medicines for this? See side effects and what helps</Link>
        </div>
      )}
    </div>
  )
}

/**
 * The diet and lifestyle library. Public at /diet-and-lifestyle; inside the app at /app/diet, where home is the person's
 * country (see AppPlans). Kept free of sign-in code so the public page stays light.
 */
export default function Plans({ base, inApp = false, home = '' }) {
  const { id } = useParams()
  const body = id ? <Detail key={id} id={id} base={base} home={home} inApp={inApp} /> : <Library base={base} inApp={inApp} />
  if (inApp) return <div className="page">{body}</div>
  return (
    <>
      <SiteHeader><Link className="wide-only" to="/help">Urgent help</Link><Link className="btn" to="/app">Open Pulse</Link></SiteHeader>
      <main id="main" className="page">{body}</main>
      <SiteFooter />
    </>
  )
}
