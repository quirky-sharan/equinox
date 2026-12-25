import { useQuery } from '@tanstack/react-query'
import { LocateFixed, Navigation, Phone } from 'lucide-react'
import { Suspense, lazy, useState } from 'react'
import { ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { distance, tel } from '../lib/format'
import { useSession } from '../lib/session'

const CareMap = lazy(() => import('../components/CareMap'))
const KINDS = { hospital: 'Hospitals', clinic: 'Clinics', pharmacy: 'Pharmacies' }
const NOTHING = []

export default function Care() {
  usePageTitle('Find care')
  const { me } = useSession()
  const [spot, setSpot] = useState(null)
  const [kind, setKind] = useState('hospital')
  const [active, setActive] = useState(null)
  const [query, setQuery] = useState('')
  const [asked, setAsked] = useState('')
  const [problem, setProblem] = useState('')
  const [locating, setLocating] = useState(false)
  const towns = useQuery({ queryKey: ['towns', asked], queryFn: () => api(`/care/search?q=${encodeURIComponent(asked)}`), enabled: !!asked, staleTime: Infinity })
  const places = useQuery({
    queryKey: ['care', kind, spot?.lat, spot?.lng], enabled: !!spot, staleTime: 600_000,
    queryFn: () => api(`/care/nearby?kind=${kind}&lat=${spot.lat.toFixed(3)}&lng=${spot.lng.toFixed(3)}`),
  })

  const locate = () => {
    setProblem('')
    if (!navigator.geolocation) return setProblem('Your browser can’t share its location. Search for your town instead.')
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setLocating(false); setAsked(''); setSpot({ lat: coords.latitude, lng: coords.longitude, label: 'you' }) },
      () => { setLocating(false); setProblem('We couldn’t get your location. Search for your town or area instead.') },
      { timeout: 12_000, maximumAge: 300_000 },
    )
  }

  return (
    <div className="page">
      <div className="stack" style={{ '--gap': '.6rem' }}>
        <h1 className="h1">Find care <em>nearby</em></h1>
        <p className="lead">Emergency? Don’t search. <a className="link" href={tel(me.help.emergency)}>Call {me.help.emergency}</a>.</p>
      </div>
      <div className="stack">
        <div className="row">
          <button className="btn" onClick={locate} disabled={locating}><LocateFixed size={19} aria-hidden /> {locating ? 'Finding you…' : 'Use my location'}</button>
          <form className="box" style={{ flex: '1 1 16rem', minWidth: 0, maxWidth: '26rem' }} onSubmit={(e) => { e.preventDefault(); if (query.trim().length > 1) setAsked(query.trim()) }}>
            <input aria-label="Town or area" placeholder="or type a town or area" value={query} maxLength={100} onChange={(e) => setQuery(e.target.value)}
              style={{ flex: 1, minWidth: 0, border: 0, background: 'none', outline: 'none', paddingInline: '.9rem' }} />
            <button className="btn quiet" style={{ minHeight: '2.6rem' }}>Search</button>
          </form>
        </div>
        <ErrorNote error={problem || towns.error} retry={towns.error ? towns.refetch : undefined} />
        {asked && towns.data?.length === 0 && <p className="muted">No match for “{asked}”. Try adding the city or country.</p>}
        {asked && towns.data?.length > 0 && (
          <div className="chips" style={{ margin: 0 }}>{towns.data.map((t) => <button key={t.label} className="chip" aria-pressed={spot?.label === t.label} onClick={() => { setSpot(t); setAsked('') }}>{t.label}</button>)}</div>
        )}
        <p className="small muted">Your location is rounded to about 100 metres, used for this search and not saved.</p>
      </div>
      {spot && (
        <>
          <div className="row between">
            <div className="segments" role="group" aria-label="Type of place">{Object.entries(KINDS).map(([k, label]) => <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setActive(null) }}>{label}</button>)}</div>
            <span className="small muted">Near {spot.label}</span>
          </div>
          <ErrorNote error={places.error} retry={places.refetch} />
          {places.isPending && <Loading />}
          {places.data?.length === 0 && <p className="muted">We found no {KINDS[kind].toLowerCase()} within 25 km. The map data can be incomplete, so try a local search too.</p>}
          {places.data?.length > 0 && (
            <div className="care">
              <ol className="list">
                {places.data.map((p, i) => (
                  <li key={p.id} style={{ paddingBlock: '1.1rem', display: 'grid', gap: '.35rem' }} onMouseEnter={() => setActive(p.id)}>
                    <h2 className="h3">{i + 1}. {p.name}</h2>
                    <p className="small muted">{[distance(p.distance_m), p.address].filter(Boolean).join(' · ')}</p>
                    {p.hours && <p className="small muted">Listed hours: {p.hours}</p>}
                    <div className="row small" style={{ '--gap': '.3rem 1.2rem' }}>
                      {p.phone && <a className="link row" style={{ '--gap': '.35rem' }} href={tel(p.phone)}><Phone size={15} aria-hidden /> {p.phone}</a>}
                      <a className="link row" style={{ '--gap': '.35rem' }} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address}`)}`}>
                        <Navigation size={15} aria-hidden /> {p.phone ? 'Directions' : 'Directions and phone'}</a>
                    </div>
                  </li>
                ))}
              </ol>
              <Suspense fallback={<div className="map" />}><CareMap center={spot} places={places.data ?? NOTHING} active={active} onPick={setActive} /></Suspense>
            </div>
          )}
          <p className="small muted">Listings come from OpenStreetMap through Geoapify. We haven’t checked them, so phone ahead.</p>
        </>
      )}
    </div>
  )
}
