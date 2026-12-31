import { useMutation } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import TwoStep from '../components/TwoStep'
import { Dialog, ErrorNote, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { COUNTRIES } from '../lib/countries'
import { confirmIdentity, deleteLogin, explain, usesOnlyPhone, usesPassword } from '../lib/firebase'
import { profileProgress } from '../lib/profile'
import { useSession } from '../lib/session'

const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const LONG = [
  ['allergies', 'Allergies', 'Penicillin, peanuts'], ['medications', 'Medicines you take', 'Include the pill, vitamins and supplements'],
  ['conditions', 'Ongoing conditions', 'Asthma, diabetes'], ['family_history', 'Conditions in your family', 'Heart disease before 60'],
  ['habits', 'Habits that matter', 'Smoking, alcohol, night shifts'],
]

function Details() {
  const { me, setMe } = useSession()
  const start = { name: me.name, country: me.country, birth_year: me.birth_year, ...me.profile }
  const [form, setForm] = useState(start)
  const [saved, setSaved] = useState(false)
  const save = useMutation({
    mutationFn: () => {
      const { name, country, birth_year, ...profile } = form
      const number = (value) => (value === '' || value == null ? null : Number(value))
      return api('/me', { method: 'PATCH', body: { name, country, birth_year: Number(birth_year), profile: { ...profile, height_cm: number(profile.height_cm), weight_kg: number(profile.weight_kg) } } })
    },
    onSuccess: (data) => { setMe(data); setSaved(true) },
  })
  const { done, total } = profileProgress(form)
  const field = (key) => ({ className: 'input', value: form[key] ?? '', onChange: (e) => { setForm({ ...form, [key]: e.target.value }); setSaved(false) } })
  return (
    <form className="card stack" style={{ '--gap': '1.5rem' }} onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <div><h2 className="h2">About you</h2><p className="muted">The more Pulse knows about your health history, the better its questions and the safer its answers. Health details are optional; write “none” where nothing applies.</p></div>
      <div className="stack" style={{ '--gap': '.5rem' }}>
        <p className="small" id="profile-progress"><strong>{done === total ? 'Your profile is complete' : `${done} of ${total} key details added`}</strong> <span className="muted">{done === total ? 'Pulse uses it in every check.' : 'Sex, allergies, medicines, conditions, family and habits matter most.'}</span></p>
        <div className="progress wide-bar" role="progressbar" aria-labelledby="profile-progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ transform: `scaleX(${done / total})` }} /></div>
      </div>
      <div className="form-grid">
        <label className="field full"><span>Name</span><input required maxLength={100} autoComplete="name" {...field('name')} /></label>
        <label className="field"><span>Country</span><select {...field('country')}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
        <label className="field"><span>Year of birth</span><input required type="number" min={1900} max={new Date().getFullYear() - 18} {...field('birth_year')} /></label>
        <label className="field"><span>Sex</span><select {...field('sex')}><option value="">Choose</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="undisclosed">Prefer not to say</option></select></label>
        <label className="field"><span>Blood group</span><select {...field('blood_group')}><option value="">Choose</option>{BLOOD.map((b) => <option key={b}>{b}</option>)}<option value="unknown">I don’t know</option></select></label>
        <label className="field"><span>Height (cm)</span><input type="number" min={50} max={260} {...field('height_cm')} /></label>
        <label className="field"><span>Weight (kg)</span><input type="number" min={20} max={400} step="0.1" {...field('weight_kg')} /></label>
        {LONG.map(([key, label, hint]) => <label key={key} className="field full"><span>{label}</span><textarea rows={2} maxLength={600} placeholder={hint} {...field(key)} style={{ minHeight: '3.4rem' }} /></label>)}
      </div>
      <ErrorNote error={save.error} retry={save.error?.status >= 500 || save.error?.status === 0 ? () => save.mutate() : undefined} />
      <div className="row"><button className="btn" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button><span role="status">{saved && 'Saved.'}</span></div>
    </form>
  )
}

function DeleteAccount({ onClose }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const remove = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await confirmIdentity(password) // first, so nothing is deleted if this fails
      await api('/me', { method: 'DELETE' })
      await deleteLogin()
      location.replace('/')
    } catch (e) {
      setError(explain(e) || 'Please confirm it’s you to delete the account.')
      setBusy(false)
    }
  }
  return (
    <Dialog title="Delete your account?" onClose={onClose}>
      <p>Your profile, checks, conversations, reminders, tests, appointments, family connections and sign-in will be deleted for good. We can’t bring them back. Download your data first if you want a copy.</p>
      <form className="stack" onSubmit={remove}>
        {usesPassword()
          ? <label className="field"><span>Your password, to confirm it’s you</span><input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          : usesOnlyPhone() ? null : <p className="muted">Google will ask you to choose your account to confirm it’s you.</p>}
        <ErrorNote error={error} />
        <div className="row"><button className="btn danger" disabled={busy}>{busy ? 'Deleting…' : 'Delete everything'}</button><button type="button" className="btn quiet" onClick={onClose}>Keep my account</button></div>
      </form>
    </Dialog>
  )
}

export default function Profile() {
  usePageTitle('Profile')
  const { me, setMe, signOut } = useSession()
  const [deleting, setDeleting] = useState(false)
  const training = useMutation({ mutationFn: (on) => api('/me', { method: 'PATCH', body: { training_opt_in: on } }), onSuccess: setMe })
  const download = useMutation({
    mutationFn: async () => {
      const data = await api('/me/export')
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      Object.assign(document.createElement('a'), { href: url, download: 'pulse-my-data.json' }).click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
  })
  return (
    <div className="page narrow">
      <div className="row between"><div><h1 className="h1">Your <em>profile</em></h1><p className="muted">{me.email || me.phone}</p></div><button className="btn quiet" onClick={signOut}>Sign out</button></div>
      <Details key={me.country} />
      <TwoStep />
      <section className="card stack" style={{ '--gap': '1.5rem' }}>
        <h2 className="h2">Privacy</h2>
        <label className="switch">
          <span className="stack" style={{ '--gap': '.3rem' }}><strong>Help improve Pulse</strong><span className="small muted">Use my finished assessments, without my name, email or account number, to test and train Pulse. Turning this off also removes past ones from future use.</span></span>
          <input type="checkbox" role="switch" checked={training.isPending ? training.variables : me.training_opt_in} disabled={training.isPending || me.demo} onChange={(e) => training.mutate(e.target.checked)} />
        </label>
        <ErrorNote error={training.error || download.error} retry={training.error ? () => training.mutate(training.variables) : () => download.mutate()} />
        <div className="row"><button className="btn quiet" disabled={download.isPending} onClick={() => download.mutate()}><Download size={18} aria-hidden /> Download my data</button>
          {!me.demo && <button className="btn quiet" onClick={() => setDeleting(true)}>Delete my account</button>}</div>
        <p className="small row" style={{ '--gap': '.2rem 1.2rem' }}><Link className="link" to="/privacy">Privacy policy</Link><Link className="link" to="/terms">Terms</Link><Link className="link" to="/cookies">Cookies</Link><Link className="link" to="/disclaimer">Medical disclaimer</Link><Link className="link" to="/app/trends">Trends</Link></p>
      </section>
      {deleting && <DeleteAccount onClose={() => setDeleting(false)} />}
    </div>
  )
}
