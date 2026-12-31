import { useQuery } from '@tanstack/react-query'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { CrisisCall, EmergencyCall } from '../components/HelpLines'
import SiteFooter from '../components/SiteFooter'
import { SiteHeader, usePageTitle } from '../components/ui'
import { COUNTRIES } from '../lib/countries'
import { countryHere, helpFor } from '../lib/help'
import { publicApi } from '../lib/http'

const noChange = () => () => {}

export default function Help() {
  usePageTitle('Urgent help')
  const [picked, setPicked] = useState('')
  // The page is built in advance, before anyone knows who will read it: numbers and country names appear once it is live.
  const live = useSyncExternalStore(noChange, () => true, () => false)
  // The device's own time zone answers at once, and is never replaced by a later guess: a number that changes while
  // someone is reaching for it is worse than none. Our server is asked only when the time zone says nothing.
  const here = useMemo(() => (live ? countryHere() : ''), [live])
  const { data, isFetching } = useQuery({ queryKey: ['region'], queryFn: () => publicApi('/region'), staleTime: Infinity, retry: false, enabled: live && !here })
  const country = picked || here || data?.country || ''
  const help = live && !(isFetching && !country) ? helpFor(country) : null
  return (
    <>
      <SiteHeader />
      <main id="main" className="legal stack" style={{ '--gap': '2.5rem' }}>
        <div className="stack">
          <h1 className="h1">Get help <em>now</em></h1>
          <label className="field" style={{ maxWidth: '22rem' }}>
            <span>Where are you?</span>
            <select className="input" value={country} onChange={(e) => setPicked(e.target.value)}>
              <option value="">Choose your country</option>
              {live && COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </label>
        </div>
        <div className="stack">
          <h2 className="h2">Someone’s life could be at risk</h2>
          <p className="muted">Chest pain or pressure, trouble breathing, a drooping face or slurred speech, heavy bleeding, fainting, a seizure, a severe allergic reaction, or an overdose.</p>
          {help ? <EmergencyCall help={help} /> : (
            <div className="stack" style={{ '--gap': '.5rem' }}>
              <span className="btn danger big">Finding your local number…</span>
              <p className="small muted">In a hurry? <a className="link" href="tel:112">112</a> works from mobile phones in most countries.</p>
            </div>
          )}
        </div>
        <div className="stack">
          <h2 className="h2">You’re thinking about ending your life, or hurting yourself</h2>
          <p className="muted">You don’t have to be sure, and you don’t have to explain it well. Trained people are there to listen. If you might act on it now, call the emergency number above or go to the nearest hospital, and stay near someone if you can.</p>
          <CrisisCall help={help || helpFor('')} />
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
