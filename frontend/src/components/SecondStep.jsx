import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../lib/api'
import { saveDevice } from '../lib/device'
import { ErrorNote, Logo, usePageTitle } from './ui'

/** Asked after signing in, when the person has turned on two-step sign-in. */
export default function SecondStep({ uid, onDone, signOut }) {
  usePageTitle('Enter your code')
  const [code, setCode] = useState('')
  const [remember, setRemember] = useState(false)
  const verify = useMutation({
    mutationFn: () => api('/me/two-step/verify', { method: 'POST', body: { code: code.trim(), remember } }),
    onSuccess: ({ device }) => { saveDevice(uid, device, remember); return onDone() },
  })
  return (
    <main className="auth-form second-step">
      <Logo />
      <h1 className="h1">One more <em>step</em></h1>
      <p className="muted">Open your authenticator app and enter the 6-digit code for Pulse.</p>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); verify.mutate() }}>
        <label className="field"><span>Code</span><input className="input otp" required minLength={6} maxLength={12} autoFocus autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} />
          <small>Lost your phone? Enter one of your recovery codes instead.</small></label>
        <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /><span>Don’t ask again on this device for 30 days</span></label>
        <ErrorNote error={verify.error} />
        <button className="btn block" disabled={verify.isPending}>{verify.isPending ? 'Checking…' : 'Continue'}</button>
      </form>
      <button className="link small" style={{ justifySelf: 'start' }} onClick={signOut}>Sign out</button>
    </main>
  )
}
