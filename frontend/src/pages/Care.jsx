import { useQuery } from '@tanstack/react-query'
import { CalendarPlus, LocateFixed, Navigation, Phone, Search } from 'lucide-react'
import { Suspense, lazy, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Places } from '../components/CareAdvice'
import { ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { distance, tel } from '../lib/format'
import { useSession } from '../lib/session'

const CareMap = lazy(() => import('../components/CareMap'))
const KINDS = { doctor: 'Doctors', hospital: 'Hospitals', lab: 'Labs', pharmacy: 'Pharmacies' }
const NOTHING = []
const mapSearch = (words) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(words)}`

function Place({ place, n, kind, who, check, onHover }) {
  return (
    <li className="place" onMouseEnter={onHover}>
      <h2 className="h3">{n}. {place.name}</h2>
      <p className="small muted">{[distance(place.distance_m), place.address].filter(Boolean).join(' · ')}</p>
      {place.match && who && <span className="pill">{who}</span>}
      {place.hours && <p className="small muted">Listed hours: {place.hours}</p>}
      <div className="row" style={{ '--gap': '.5rem' }}>
        {place.phone
          ? <a className="btn small-btn" href={tel(place.phone)} aria-label={`Call ${place.name}, ${place.phone}`}><Phone size={16} aria-hidden /> Call {place.phone}</a>
          : <a className="btn quiet small-btn" target="_blank" rel="noreferrer" href={mapSearch(`${place.name}, ${place.address}`)}><Search size={16} aria-hidden /> Find the phone number</a>}
        <a className="btn quiet small-btn" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}><Navigation size={16} aria-hidden /> Directions</a>
        {(kind === 'doctor' || kind === 'hospital') && (
          <Link className="btn quiet small-btn" to="/app/appointments" state={{ visit: { doctor: place.name, phone: place.phone || '', address: place.address, specialty: kind === 'doctor' && place.match ? who : '', assessment_id: check } }}>
            <CalendarPlus size={16} aria-hidden /> Save appointment</Link>
        )}
      </div>
    </li>
  )
}

export default function Care() {
  usePageTitle('Find care')
  const { me } = useSession()
  const [params, setParams] = useSearchParams()
  const kind = KINDS[params.get('kind')] ? params.get('kind') : 'doctor'
  const specialty = params.get('for') || 'general'
  const [spot, setSpot] = useState(null)
  const [active, setActive] = useState(null)
  const [query, setQuery] = useState('')
  const [asked, setAsked] = useState('')
  const [problem, setProblem] = useState('')
  const [locating, setLocating] = useState(false)
  const choose = (changes) => {
    setActive(null)
    setParams((old) => { const next = new URLSearchParams(old); Object.entries(changes).forEach(([k, v]) => next.set(k, v)); return next }, { replace: true })
  }

  const towns = useQuery({ queryKey: ['towns', asked], queryFn: () => api(`/care/search?q=${encodeURIComponent(asked)}`), enabled: !!asked, staleTime: Infinity })
  const places = useQuery({
    queryKey: ['care', kind, kind === 'doctor' ? specialty : '', spot?.lat, spot?.lng], enabled: !!spot, staleTime: 600_000,
    queryFn: () => api(`/care/nearby?kind=${kind}&specialty=${kind === 'doctor' ? specialty : 'general'}&lat=${spot.lat.toFixed(3)}&lng=${spot.lng.toFixed(3)}`),
  })
  const city = spot?.city || places.data?.find((p) => p.city)?.city || ''
  const options = useQuery({
    queryKey: ['care-options', specialty, city], staleTime: Infinity, placeholderData: (old) => old,
    queryFn: () => api(`/care/options?specialty=${encodeURIComponent(specialty)}&city=${encodeURIComponent(city)}`),
  })
  const who = options.data?.specialties.find((s) => s.key === specialty)?.who || 'Doctor'
  const online = { doctor: options.data?.booking, lab: options.data?.labs }[kind]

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
        <div className="segments" style={{ justifySelf: 'start' }} role="group" aria-label="What are you looking for?">{Object.entries(KINDS).map(([k, label]) => <button key={k} aria-pressed={kind === k} onClick={() => choose({ kind: k })}>{label}</button>)}</div>
        {kind === 'doctor' && (
          <label className="field" style={{ maxWidth: '26rem' }}><span>Which kind of doctor?</span>
            <select className="input" value={specialty} onChange={(e) => choose({ for: e.target.value })}>
              {(options.data?.specialties || [{ key: specialty, who, plain: '' }]).map((s) => <option key={s.key} value={s.key}>{s.who}{s.plain && ` (${s.plain})`}</option>)}
            </select>
          </label>
        )}
        <div className="row">
          <button className="btn" onClick={locate} disabled={locating}><LocateFixed size={19} aria-hidden /> {locating ? 'Finding you…' : 'Use my location'}</button>
          <form className="box" style={{ flex: '1 1 16rem', minWidth: 0, maxWidth: '26rem' }} onSubmit={(e) => { e.preventDefault(); if (query.trim().length > 1) setAsked(query.trim()) }}>
            <input aria-label="Town or area" placeholder="or type a town or area" value={query} maxLength={100} onChange={(e) => setQuery(e.target.value)}
              style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', border: 0, background: 'none', outline: 'none', paddingInline: '.9rem' }} />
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
      {online?.length > 0 && (
        <section className="stack" style={{ '--gap': '.6rem' }}><h2 className="label">{kind === 'lab' ? 'Book a test online' : 'Book online'}</h2><Places places={online} /></section>
      )}
      {spot && (
        <>
          <div className="row between"><h2 className="h2">{kind === 'doctor' ? `${who}s` : KINDS[kind]} <em>near {spot.label}</em></h2>
            <a className="link small" target="_blank" rel="noreferrer" href={mapSearch(`${kind === 'doctor' ? who : KINDS[kind]} near ${spot.label === 'you' ? 'me' : spot.label}`)}>Search Google Maps too</a></div>
          <ErrorNote error={places.error} retry={places.refetch} />
          {places.isPending && <Loading />}
          {places.data?.length === 0 && <p className="muted">We found none within 25 km. The free map we use is missing many places, so try Google Maps with the link above{online?.length > 0 && ', or book online'}.</p>}
          {places.data?.length > 0 && (
            <>
              {kind === 'doctor' && !places.data.some((p) => p.match) && <p className="note">Our map lists no {who.toLowerCase()} by name here, so these are general clinics and hospitals. Phone and ask if they have one.</p>}
              <div className="care">
                <ol className="list">
                  {places.data.map((p, i) => <Place key={p.id} place={p} n={i + 1} kind={kind} who={kind === 'doctor' ? who : ''} check={params.get('check')} onHover={() => setActive(p.id)} />)}
                </ol>
                <Suspense fallback={<div className="map" />}><CareMap center={spot} places={places.data ?? NOTHING} active={active} onPick={setActive} /></Suspense>
              </div>
            </>
          )}
          <p className="small muted">Listings come from OpenStreetMap through Geoapify. We haven’t checked them, so phone ahead.</p>
        </>
      )}
    </div>
  )
}
