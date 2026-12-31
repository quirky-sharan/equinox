import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { ErrorNote, Loading, Logo, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { COUNTRIES } from '../lib/countries'
import { nameTyped } from '../lib/firebase'
import { publicApi } from '../lib/http'
import { useSession } from '../lib/session'
import { safeNext } from '../lib/store'

const New = ({ to, children }) => <Link className="link" to={to} target="_blank">{children}</Link>

export default function Welcome() {
  usePageTitle('Welcome')
  const { login, me, meError, retry, setMe, signOut } = useSession()
  const [params] = useSearchParams()
  const [form, setForm] = useState({})
  const [agreed, setAgreed] = useState({})
  const guess = useQuery({ queryKey: ['region', ''], queryFn: () => publicApi('/region'), staleTime: Infinity })
  const country = form.country ?? me?.country ?? guess.data?.country ?? ''
  const region = useQuery({ queryKey: ['region', country], queryFn: () => publicApi(`/region?country=${country}`), enabled: !!country, staleTime: Infinity })
  // Follows the country's default until the person touches the switch themselves.
  const training = form.training ?? region.data?.training_default ?? false

  const name = form.name ?? (me?.name || nameTyped())

  const save = useMutation({
    mutationFn: () => api('/me/onboarding', {
      method: 'POST',
      body: { name: name.trim(), country, birth_year: Number(form.year ?? me.birth_year), ...agreed, training },
    }),
    onSuccess: setMe,
  })

  if (!login) return <Navigate to="/sign-in" replace />
  if (meError) return <main className="center-page"><ErrorNote error={meError} retry={retry} /></main>
  if (!me) return <Loading full />
  if (!me.needs_consent) return <Navigate to={safeNext(params)} replace />

  const returning = !!me.birth_year
  const latest = new Date().getFullYear() - 18
  const box = (key, label) => (
    <label className="check"><input type="checkbox" required checked={!!agreed[key]} onChange={(e) => setAgreed({ ...agreed, [key]: e.target.checked })} /><span>{label}</span></label>
  )
  return (
    <main className="legal stack" style={{ '--gap': '2.2rem' }}>
      <div className="row between"><Logo /><button className="link small" onClick={signOut}>Sign out</button></div>
      <div className="stack">
        <h1 className="h1">{returning ? <>Our terms have <em>changed</em></> : <>Before we <em>begin</em></>}</h1>
        <p className="lead">{returning ? 'Please look through them and agree again to carry on.' : 'A few details so that Pulse can be useful, and a few things we both need to be clear about.'}</p>
      </div>
      <form className="stack" style={{ '--gap': '2.2rem' }} onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
        <div className="form-grid">
          <label className="field full"><span>What should Pulse call you?</span>
            <input className="input" required maxLength={100} autoComplete="given-name" value={name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="field"><span>Country</span>
            <select className="input" required value={country} onChange={(e) => setForm({ ...form, country: e.target.value })}>
              <option value="" disabled>Choose</option>
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select><small>Sets the right emergency numbers.</small></label>
          <label className="field"><span>Year of birth</span>
            <input className="input" required type="number" inputMode="numeric" min={1900} max={latest} placeholder="1995" value={form.year ?? me.birth_year ?? ''} onChange={(e) => setForm({ ...form, year: e.target.value })} />
            <small>Pulse is for people aged 18 and over.</small></label>
        </div>
        <fieldset className="card stack" style={{ margin: 0 }}>
          <legend className="sr">Agreements</legend>
          {box('adult', 'I am 18 or older and I’m using Pulse for myself.')}
          {box('disclaimer', <>I understand that Pulse is AI, can be wrong, and is <strong>not a doctor or an emergency service</strong>. I have read the <New to="/disclaimer">Medical disclaimer</New>.</>)}
          {box('terms', <>I agree to the <New to="/terms">Terms of use</New>.</>)}
          {box('privacy', <>I have read the <New to="/privacy">Privacy policy</New>.</>)}
          {box('health_data', 'I consent to Pulse processing the health information I share, including through AI providers in other countries, so that it can answer me.')}
        </fieldset>
        <label className="card switch">
          <span className="stack" style={{ '--gap': '.3rem' }}>
            <strong>Help improve Pulse {training ? '(on)' : '(off)'}</strong>
            <span className="small muted">Lets us use your finished assessments, without your name, email or account number, to test and train Pulse. Optional. Change it any time in your profile.</span>
          </span>
          <input type="checkbox" role="switch" checked={training} disabled={!country} onChange={(e) => setForm({ ...form, training: e.target.checked })} />
        </label>
        <ErrorNote error={save.error} retry={save.error?.status >= 500 || save.error?.status === 0 ? () => save.mutate() : undefined} />
        <button className="btn big" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Agree and continue'}</button>
      </form>
    </main>
  )
}
