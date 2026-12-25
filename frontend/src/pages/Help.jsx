import { useQuery } from '@tanstack/react-query'
import { useState, useSyncExternalStore } from 'react'
import { CrisisCall, EmergencyCall } from '../components/HelpLines'
import SiteFooter from '../components/SiteFooter'
import { SiteHeader, usePageTitle } from '../components/ui'
import { publicApi } from '../lib/http'
import { COUNTRIES } from '../lib/countries'

// Shown at once and whenever our server can't be reached: help must never wait for a request.
const noChange = () => () => {}
const ANYWHERE = { emergency: '112', emergency_known: false, crisis_directory: 'https://findahelpline.com' }

export default function Help() {
  usePageTitle('Urgent help')
  const [picked, setPicked] = useState('')
  const { data } = useQuery({ queryKey: ['region', picked], queryFn: () => publicApi(`/region?country=${picked}`), staleTime: Infinity })
  const help = data?.help || ANYWHERE
  // Country names come from the browser's own locale data, which differs from the build machine's: list them once live.
  const live = useSyncExternalStore(noChange, () => true, () => false)
  return (
    <>
      <SiteHeader />
      <main id="main" className="legal stack" style={{ '--gap': '2.5rem' }}>
        <div className="stack">
          <h1 className="h1">Get help <em>now</em></h1>
          <label className="field" style={{ maxWidth: '22rem' }}>
            <span>Where are you?</span>
            <select className="input" value={picked || data?.country || ''} onChange={(e) => setPicked(e.target.value)}>
              <option value="">Choose your country</option>
              {live && COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </label>
        </div>
        <div className="stack">
          <h2 className="h2">Someone’s life could be at risk</h2>
          <p className="muted">Chest pain or pressure, trouble breathing, a drooping face or slurred speech, heavy bleeding, fainting, a seizure, a severe allergic reaction, or an overdose.</p>
          <EmergencyCall help={help} />
        </div>
        <div className="stack">
          <h2 className="h2">You’re thinking about ending your life, or hurting yourself</h2>
          <p className="muted">You don’t have to be sure, and you don’t have to explain it well. Trained people are there to listen. If you might act on it now, call the emergency number above or go to the nearest hospital, and stay near someone if you can.</p>
          <CrisisCall help={help} />
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
