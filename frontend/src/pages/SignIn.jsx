import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { ErrorNote, Logo, usePageTitle } from '../components/ui'
import Doctor from '../doctor/Doctor'
import { explain, resetPassword, signIn, signUp, withGoogle } from '../lib/firebase'
import { useSession } from '../lib/session'
import { safeNext } from '../lib/store'

const COPY = {
  in: { title: <>Welcome <em>back</em></>, button: 'Sign in', page: 'Sign in' },
  up: { title: <>Create your <em>private space</em></>, button: 'Create account', page: 'Create account' },
  reset: { title: <>Reset your <em>password</em></>, button: 'Send reset link', page: 'Reset password' },
}

const GoogleMark = () => (
  <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z" />
    <path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 10.5 19.4l-8-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" />
  </svg>
)

export default function SignIn() {
  const { login } = useSession()
  const [params] = useSearchParams()
  const [mode, setMode] = useState(params.get('new') ? 'up' : 'in')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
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
        {mode !== 'reset' && (
          <>
            <button className="btn quiet block" disabled={busy} onClick={() => attempt(withGoogle)}><GoogleMark /> Continue with Google</button>
            <div className="or">or</div>
          </>
        )}
        <form className="stack" onSubmit={submit}>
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
        </form>
        <div className="row between small">
          {mode === 'in' && <><button className="link" onClick={() => switchTo('up')}>Create an account</button><button className="link" onClick={() => switchTo('reset')}>Forgot password?</button></>}
          {mode !== 'in' && <button className="link" onClick={() => switchTo('in')}>I already have an account</button>}
        </div>
        <p className="small muted">Feeling seriously unwell? <Link className="link" to="/help">Get urgent help</Link> instead.</p>
      </main>
      <aside className="auth-side"><p className="h2">I’ll remember <em>so you don’t have to repeat it.</em></p><Doctor mood={busy ? 'thinking' : 'greet'} /></aside>
    </div>
  )
}
