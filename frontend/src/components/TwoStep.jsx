import { useMutation } from '@tanstack/react-query'
import { Copy, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { api } from '../lib/api'
import { saveDevice } from '../lib/device'
import { useSession } from '../lib/session'
import { Dialog, ErrorNote } from './ui'

const CodeField = ({ value, onChange, hint }) => (
  <label className="field"><span>6-digit code</span><input className="input otp" required minLength={6} maxLength={12} autoComplete="one-time-code" value={value} onChange={(e) => onChange(e.target.value)} />{hint && <small>{hint}</small>}</label>
)

function TurnOn({ onClose }) {
  const { me, login, setMe } = useSession()
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)
  const start = useMutation({
    mutationFn: async () => {
      const [{ secret }, { renderSVG }] = await Promise.all([api('/me/two-step/new', { method: 'POST' }), import('uqr')])
      const link = `otpauth://totp/Pulse:${encodeURIComponent(me.email || me.phone)}?secret=${secret}&issuer=Pulse`
      return { secret, link, picture: `data:image/svg+xml,${encodeURIComponent(renderSVG(link, { border: 2 }))}` }
    },
  })
  const confirm = useMutation({
    mutationFn: () => api('/me/two-step/on', { method: 'POST', body: { secret: start.data.secret, code: code.trim(), remember: true } }),
    onSuccess: ({ device }) => saveDevice(login.uid, device, true),
  })
  if (confirm.data) {
    const codes = confirm.data.recovery_codes
    const done = () => { setMe({ ...me, two_step: true }); onClose() }
    return (
      <Dialog title="Save your recovery codes" onClose={done} closable={false}>
        <p>Two-step sign-in is on. If you lose your phone, <strong>these codes are the only way back into your account</strong>. Each works once. Write them down or keep them somewhere safe.</p>
        <ul className="recovery">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
        <div className="row">
          <button className="btn quiet" onClick={() => navigator.clipboard.writeText(codes.join('\n')).then(() => setCopied(true)).catch(() => {})}><Copy size={18} aria-hidden /> {copied ? 'Copied' : 'Copy'}</button>
          <button className="btn" onClick={done}>I’ve saved them</button>
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog title="Turn on two-step sign-in" onClose={onClose}>
      {!start.data ? (
        <>
          <p>You’ll need a free authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator. Install it first if you don’t have one.</p>
          <ErrorNote error={start.error} />
          <div className="row"><button className="btn" disabled={start.isPending} onClick={() => start.mutate()}>{start.isPending ? 'One moment…' : 'I have the app'}</button><button className="btn quiet" onClick={onClose}>Cancel</button></div>
        </>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); confirm.mutate() }}>
          <p>In the app, add an account and scan this. On this same phone? <a className="link" href={start.data.link}>Open it in the app</a>.</p>
          <img className="qr" src={start.data.picture} alt="QR code for your authenticator app" />
          <p className="small muted">Can’t scan it? Type this key into the app: <span className="secret">{start.data.secret.match(/.{4}/g).join(' ')}</span></p>
          <CodeField value={code} onChange={setCode} hint="The app shows a new one every 30 seconds." />
          <ErrorNote error={confirm.error} />
          <div className="row"><button className="btn" disabled={confirm.isPending}>{confirm.isPending ? 'Checking…' : 'Turn on'}</button><button type="button" className="btn quiet" onClick={onClose}>Cancel</button></div>
        </form>
      )}
    </Dialog>
  )
}

function TurnOff({ onClose }) {
  const { me, setMe } = useSession()
  const [code, setCode] = useState('')
  const off = useMutation({
    mutationFn: () => api('/me/two-step/off', { method: 'POST', body: { code: code.trim() } }),
    onSuccess: () => { setMe({ ...me, two_step: false }); onClose() },
  })
  return (
    <Dialog title="Turn off two-step sign-in?" onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); off.mutate() }}>
        <p>After this, whoever can sign in with your password, phone or Google account can open your health details.</p>
        <CodeField value={code} onChange={setCode} hint="From your authenticator app, or a recovery code." />
        <ErrorNote error={off.error} />
        <div className="row"><button className="btn danger" disabled={off.isPending}>{off.isPending ? 'Turning off…' : 'Turn off'}</button><button type="button" className="btn quiet" onClick={onClose}>Keep it on</button></div>
      </form>
    </Dialog>
  )
}

/** Free for everyone: codes come from an app on the person's phone, not from text messages. */
export default function TwoStep() {
  const { me } = useSession()
  const [open, setOpen] = useState('') // which dialog: kept, so the recovery codes stay up once it is on
  return (
    <section className="card stack">
      <div className="row between"><h2 className="h2">Two-step sign-in</h2><span className={`pill ${me.two_step ? 'u-self_care' : ''}`}><ShieldCheck size={16} aria-hidden /> {me.two_step ? 'On' : 'Off'}</span></div>
      <p className="muted">Asks for a code from your phone when you sign in, so a stolen password isn’t enough to see your health details. It’s free and works without signal.</p>
      {me.demo ? <p className="small muted">Not available in the shared demo.</p>
        : <button className={`btn ${me.two_step ? 'quiet' : ''}`} style={{ justifySelf: 'start' }} onClick={() => setOpen(me.two_step ? 'off' : 'on')}>{me.two_step ? 'Turn off' : 'Turn on'}</button>}
      {open === 'on' && <TurnOn onClose={() => setOpen('')} />}
      {open === 'off' && <TurnOff onClose={() => setOpen('')} />}
    </section>
  )
}
