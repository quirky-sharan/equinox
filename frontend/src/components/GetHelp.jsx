import { Link } from 'react-router-dom'
import Doctor from '../doctor/Doctor'
import { useSession } from '../lib/session'
import { CrisisCall, EmergencyCall } from './HelpLines'
import { Dialog, ErrorNote } from './ui'

/** Shown the moment someone writes that they might end their life. */
export function Crisis() {
  const { me } = useSession()
  return (
    <div className="page narrow">
      <div style={{ width: '12rem' }}><Doctor mood="concerned" /></div>
      <h1 className="h1">I’m really glad <em>you said that.</em></h1>
      <p className="lead">What you’re carrying sounds heavy, and you deserve a real person to talk to right now, not an AI. The people below are trained, kind, and used to hearing exactly this.</p>
      <CrisisCall help={me.help} />
      <div className="card stack">
        <h2 className="h3">If you might act on it, or you’ve already hurt yourself</h2>
        <EmergencyCall help={me.help} />
        <p className="muted">If you can, move away from anything you could use to hurt yourself, and ask someone to stay with you.</p>
      </div>
      <p className="small muted">We didn’t save that message or send it to any AI.</p>
    </div>
  )
}

/** Shown the moment an answer sounds like an emergency. It can't be closed by accident. */
export function Emergency({ flags, help, onContinue, busy, error, onward = 'continue the check' }) {
  return (
    <Dialog title="Please get help now" closable={false}>
      <p>What you described can be a sign of something serious:</p>
      <ul className="ticks" style={{ marginTop: 0 }}>{flags.map((flag) => <li key={flag}><strong>{flag}</strong></li>)}</ul>
      <EmergencyCall help={help} />
      <p className="muted small">Don’t drive yourself. If you can, unlock the door and tell someone near you. <Link className="link" to="/app/care">Nearest hospitals</Link></p>
      <ErrorNote error={error} retry={onContinue} />
      <button className="link small" style={{ justifySelf: 'start' }} disabled={busy} onClick={onContinue}>This isn’t happening now, {onward}</button>
    </Dialog>
  )
}
