import { useQuery } from '@tanstack/react-query'
import { Smartphone } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { ErrorNote, Logo, usePageTitle } from '../components/ui'
import Doctor from '../doctor/Doctor'
import { explain, resetPassword, signIn, signUp, textCode, withGoogle } from '../lib/firebase'
import { publicApi } from '../lib/http'
import { dialCode, fullNumber } from '../lib/phone'
import { useSession } from '../lib/session'
import { safeNext } from '../lib/store'

const COPY = {
  in: { title: <>Welcome <em>back</em></>, button: 'Sign in', page: 'Sign in' },
  up: { title: <>Create your <em>private space</em></>, button: 'Create account', page: 'Create account' },
  reset: { title: <>Reset your <em>password</em></>, button: 'Send reset link', page: 'Reset password' },
  phone: { title: <>Use your <em>phone</em></>, page: 'Sign in with your phone' },
}

const GoogleMark = () => (
  <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z" />
    <path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 10.5 19.4l-8-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" />
  </svg>
)

/** The number, then the code from the text. New numbers get an account by themselves. */
function PhoneForm({ country, busy, attempt, error }) {
  const [typed, setTyped] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(null) // { to, confirm }
  const robot = useRef(null)
  const send = () => attempt(async () => {
    const to = fullNumber(typed, country)
    const confirm = await textCode(to, robot.current)
    setCode('')
    setSent({ to, confirm })
  })
  return (
    <>
      {!sent ? (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); send() }}>
          <label className="field"><span>Phone number</span>
            <input className="input" required type="tel" autoComplete="tel" maxLength={24} placeholder={`${dialCode(country) || '+91'} 98765 43210`} value={typed} onChange={(e) => setTyped(e.target.value)} />
            <small>We’ll text you a code. Google sends it, keeps the number to prevent abuse, and checks that you’re a person.</small></label>
          <ErrorNote error={error} />
          <button className="btn block" disabled={busy}>{busy ? 'Sending…' : 'Text me a code'}</button>
        </form>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); attempt(() => sent.confirm(code.trim())) }}>
          <label className="field"><span>Code sent to {sent.to}</span>
            <input className="input otp" required inputMode="numeric" autoComplete="one-time-code" autoFocus minLength={6} maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} /></label>
          <ErrorNote error={error} />
          <button className="btn block" disabled={busy}>{busy ? 'One moment…' : 'Continue'}</button>
          <div className="row small"><button type="button" className="link" disabled={busy} onClick={send}>Send a new code</button><button type="button" className="link" disabled={busy} onClick={() => setSent(null)}>Change the number</button></div>
        </form>
      )}
      <div ref={robot} />
    </>
  )
}

export default function SignIn() {
  const { login } = useSession()
  const [params] = useSearchParams()
  const [mode, setMode] = useState(params.get('new') ? 'up' : 'in')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const region = useQuery({ queryKey: ['region', ''], queryFn: () => publicApi('/region'), staleTime: Infinity })
  usePageTitle(COPY[mode].page)

  if (login) return <Navigate to={safeNext(params)} replace />

  const attempt = async (work) => {
    setBusy(true)
    setError('')
    try { await work() } catch (e) { setError(explain(e) || '') }
    setBusy(false)
  }
  const submit = (event) => {
    event.preventDefault()
    const { name, email, password } = form
    if (mode === 'in') attempt(() => signIn(email.trim(), password))
    else if (mode === 'up') attempt(() => signUp(name.trim(), email.trim(), password))
    else attempt(async () => { await resetPassword(email.trim()); setSent(true) })
  }
  const switchTo = (next) => { setMode(next); setError(''); setSent(false) }
  const input = (key, props) => (
    <input className="input" required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
  )

  return (
    <div className="auth">
      <main className="auth-form">
        <Logo />
        <h1 className="h1">{COPY[mode].title}</h1>
        {(mode === 'in' || mode === 'up') && (
          <>
            <button className="btn quiet block" disabled={busy} onClick={() => attempt(withGoogle)}><GoogleMark /> Continue with Google</button>
            {region.data?.phone_sign_in && <button className="btn quiet block" style={{ marginTop: '-.7rem' }} disabled={busy} onClick={() => switchTo('phone')}><Smartphone size={19} aria-hidden /> Continue with phone</button>}
            <div className="or">or</div>
          </>
        )}
        {mode === 'phone' ? <PhoneForm country={region.data?.country} busy={busy} attempt={attempt} error={error} /> : <form className="stack" onSubmit={submit}>
          {mode === 'up' && <label className="field"><span>Your name</span>{input('name', { autoComplete: 'name', maxLength: 100 })}</label>}
          <label className="field"><span>Email</span>{input('email', { type: 'email', autoComplete: 'email' })}
            {mode === 'up' && <small>Use one you can open. You’ll need it if you forget your password.</small>}</label>
          {mode !== 'reset' && (
            <label className="field"><span>Password</span>
              {input('password', { type: 'password', autoComplete: mode === 'up' ? 'new-password' : 'current-password', minLength: mode === 'up' ? 10 : undefined })}
              {mode === 'up' && <small>At least 10 characters. A few random words work well.</small>}
            </label>
          )}
          <ErrorNote error={error} />
          {sent && <p className="note" role="status">If that address has an account, a reset link is on its way. If you don’t see it, look in spam.</p>}
          <button className="btn block" disabled={busy}>{busy ? 'One moment…' : COPY[mode].button}</button>
        </form>}
        <div className="row between small">
          {mode === 'in' && <><button className="link" onClick={() => switchTo('up')}>Create an account</button><button className="link" onClick={() => switchTo('reset')}>Forgot password?</button></>}
          {mode !== 'in' && <button className="link" onClick={() => switchTo('in')}>{mode === 'phone' ? 'Use email or Google instead' : 'I already have an account'}</button>}
        </div>
        <p className="small muted">Feeling seriously unwell? <Link className="link" to="/help">Get urgent help</Link> instead.</p>
      </main>
      <aside className="auth-side"><p className="h2">I’ll remember <em>so you don’t have to repeat it.</em></p><Doctor mood={busy ? 'thinking' : 'greet'} /></aside>
    </div>
  )
}
