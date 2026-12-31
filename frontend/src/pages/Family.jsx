import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Copy, Share2, UserPlus, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Item, Stagger } from '../components/motion'
import { Confirm, Dialog, ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { properName, when } from '../lib/format'
import { useFamily } from '../lib/routine'
import { explain, refreshVerification, sendVerification } from '../lib/firebase'
import { useSession } from '../lib/session'

const SHARES = {
  profile: ['Health details', 'Allergies, medicines, conditions, age'], checks: ['Checks and reports', 'What I told Pulse, and the results'],
  medicines: ['Medicine reminders', 'What I take, and whether I ticked it off'], tests: ['Lab tests', 'Tests and results'], visits: ['Appointments', 'Which doctor, and when'],
}
const ALL = Object.fromEntries(Object.keys(SHARES).map((key) => [key, true]))
const RELATIONS = ['Mother', 'Father', 'Wife', 'Husband', 'Partner', 'Son', 'Daughter', 'Brother', 'Sister', 'Grandparent', 'Friend']

function ShareSwitches({ value, onChange }) {
  return (
    <div className="stack shares" style={{ '--gap': '.9rem' }}>
      {Object.entries(SHARES).map(([key, [title, detail]]) => (
        <label key={key} className="switch"><span><strong>{title}</strong><br /><span className="small muted">{detail}</span></span>
          <input type="checkbox" role="switch" checked={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.checked })} /></label>
      ))}
    </div>
  )
}

const Relation = ({ label, value, onChange }) => (
  <label className="field"><span>{label}</span><input className="input" required maxLength={30} list="relations" placeholder="e.g. Mother" value={value} onChange={(e) => onChange(e.target.value)} />
    <datalist id="relations">{RELATIONS.map((r) => <option key={r} value={r} />)}</datalist></label>
)

/** Codes are tied to an email address, so it has to be proven once. Nothing else in Pulse asks for this. */
function ConfirmEmail() {
  const { me, retry } = useSession()
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const attempt = async (work) => {
    setBusy(true)
    setError('')
    try { await work() } catch (e) { setError(explain(e)) }
    setBusy(false)
  }
  const send = () => attempt(async () => { await sendVerification(); setSent(true) })
  const check = () => attempt(async () => {
    if (await refreshVerification()) await retry()
    else setError('Your email isn’t confirmed yet. Open the link in the email, then try again.')
  })
  if (!me.email) {
    return (
      <section className="card stack">
        <h2 className="h3">Family needs an email address</h2>
        <p>You signed in with your phone number, and family connections are tied to a confirmed email. To use them, sign in with Google or with an email and password instead. That is a separate account.</p>
      </section>
    )
  }
  return (
    <section className="card stack">
      <h2 className="h3">First, confirm your email</h2>
      <p>This stops strangers from posing as your family. You only do it once.</p>
      {sent && <p className="note" role="status">We asked Google to email a link to {me.email}. It often lands in spam or promotions, so look there too.</p>}
      <ErrorNote error={error} />
      <div className="row">
        <button className={`btn ${sent ? 'quiet' : ''}`} disabled={busy} onClick={send}>{sent ? 'Send it again' : 'Email me a link'}</button>
        <button className={`btn ${sent ? '' : 'quiet'}`} disabled={busy} onClick={check}>I’ve confirmed it</button>
      </div>
      <p className="small muted">No email at all? Sign out and choose “Continue with Google” with the same address. That confirms it straight away.</p>
    </section>
  )
}

function Invite({ onClose }) {
  const client = useQueryClient()
  const [email, setEmail] = useState('')
  const [relation, setRelation] = useState('')
  const [shares, setShares] = useState(ALL)
  const [copied, setCopied] = useState(false)
  const send = useMutation({
    mutationFn: () => api('/family/invites', { method: 'POST', body: { email: email.trim(), relation, shares } }),
    onSuccess: (data) => client.setQueryData(['family'], data.links),
  })
  if (send.data) {
    const message = `I’d like us to look out for each other’s health on Pulse. Sign in at ${location.origin}/app/family with ${send.data.email}, choose “I have a code” and enter ${send.data.code}. It works for 48 hours.`
    return (
      <Dialog title="Now send them this code" onClose={onClose}>
        <p className="code" aria-label="Your code">{send.data.code}</p>
        <p>It works only for someone signed in as <strong>{send.data.email}</strong>, once, within 48 hours. Send it to them yourself. We show it only now.</p>
        <div className="row">
          {navigator.share && <button className="btn" onClick={() => navigator.share({ text: message }).catch(() => {})}><Share2 size={18} aria-hidden /> Share</button>}
          <button className={`btn ${navigator.share ? 'quiet' : ''}`} onClick={() => navigator.clipboard.writeText(message).then(() => setCopied(true), () => {})}><Copy size={18} aria-hidden /> {copied ? 'Copied' : 'Copy message'}</button>
          <button className="btn quiet" onClick={onClose}>Done</button>
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog title="Invite someone" onClose={onClose}>
      <form className="stack" style={{ '--gap': '1.1rem' }} onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
        <label className="field"><span>The email they use, or will use, for Pulse</span><input className="input" type="email" required maxLength={320} autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <Relation label="They are my" value={relation} onChange={setRelation} />
        <p className="label">What they can see about me</p>
        <ShareSwitches value={shares} onChange={setShares} />
        <p className="small muted">They choose for themselves what you can see. Nothing is shared until they accept, and either of you can stop at any time.</p>
        <ErrorNote error={send.error} />
        <div className="row"><button className="btn" disabled={send.isPending}>{send.isPending ? 'Creating…' : 'Create a code'}</button><button type="button" className="btn quiet" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  )
}

function Accept({ onClose }) {
  const { me } = useSession()
  const client = useQueryClient()
  const [code, setCode] = useState('')
  const [relation, setRelation] = useState('')
  const [shares, setShares] = useState(ALL)
  const look = useMutation({ mutationFn: () => api('/family/invites/look', { method: 'POST', body: { code } }) })
  const accept = useMutation({
    mutationFn: () => api('/family/invites/accept', { method: 'POST', body: { code, relation, shares } }),
    onSuccess: (links) => { client.setQueryData(['family'], links); onClose() },
  })
  if (!look.data) {
    return (
      <Dialog title="Enter your code" onClose={onClose}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); look.mutate() }}>
          <p className="muted">You’re signed in as {me.email}. The code works only if it was made for this address.</p>
          <label className="field"><span>Code</span><input className="input code-input" required minLength={8} maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD-EFGH" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></label>
          <ErrorNote error={look.error} />
          <div className="row"><button className="btn" disabled={look.isPending}>{look.isPending ? 'Checking…' : 'Continue'}</button><button type="button" className="btn quiet" onClick={onClose}>Cancel</button></div>
        </form>
      </Dialog>
    )
  }
  const theirs = Object.keys(SHARES).filter((key) => look.data.they_share[key]).map((key) => SHARES[key][0].toLowerCase())
  return (
    <Dialog title={`Connect with ${properName(look.data.name)}?`} onClose={onClose}>
      <form className="stack" style={{ '--gap': '1.1rem' }} onSubmit={(e) => { e.preventDefault(); accept.mutate() }}>
        <p>{look.data.email} added you as “{look.data.calls_you}”. {theirs.length ? <>You’ll see their {theirs.join(', ')}.</> : 'They aren’t sharing anything with you yet.'}</p>
        <Relation label="They are my" value={relation} onChange={setRelation} />
        <p className="label">What they can see about me</p>
        <ShareSwitches value={shares} onChange={setShares} />
        <p className="small muted">Accept only if you know this person and they gave you the code themselves. You can change or stop this at any time.</p>
        <ErrorNote error={accept.error} />
        <div className="row"><button className="btn" disabled={accept.isPending}>{accept.isPending ? 'Connecting…' : 'Accept and connect'}</button><button type="button" className="btn quiet" onClick={onClose}>Not now</button></div>
      </form>
    </Dialog>
  )
}

function Manage({ link, change, onClose, onRemove }) {
  const [shares, setShares] = useState({ ...link.i_share })
  return (
    <Dialog title={`What ${properName(link.name) || link.relation} can see`} onClose={onClose}>
      <ShareSwitches value={shares} onChange={setShares} />
      <ErrorNote error={change.error} />
      <div className="row"><button className="btn" disabled={change.isPending} onClick={() => change.mutate({ to: `/${link.id}`, method: 'PATCH', body: { shares } }, { onSuccess: onClose })}>Save</button>
        <button className="btn quiet" onClick={onRemove}>Disconnect</button></div>
    </Dialog>
  )
}

export default function Family() {
  usePageTitle('Family')
  const { me } = useSession()
  const { data, error, refetch, isPending, change } = useFamily()
  const [open, setOpen] = useState(null) // 'invite', 'accept', { manage }, { remove }
  const close = () => setOpen(null)
  const show = (what) => { change.reset(); setOpen(what) }
  const active = data?.filter((l) => l.status === 'active') || []
  const waiting = data?.filter((l) => l.status === 'pending') || []
  return (
    <div className="page">
      <div className="row between">
        <div className="stack" style={{ '--gap': '.5rem', maxWidth: '38rem' }}><h1 className="h1">Look out for <em>each other</em></h1><p className="lead">Connect with family you trust and see how each other is doing: checks, medicines, tests and appointments.</p></div>
        {me.email_confirmed && !me.demo && <div className="row"><button className="btn" onClick={() => show('invite')}><UserPlus size={19} aria-hidden /> Invite someone</button><button className="btn quiet" onClick={() => show('accept')}>I have a code</button></div>}
      </div>
      {!me.email_confirmed && !me.demo && <ConfirmEmail />}
      {isPending && <Loading />}
      <ErrorNote error={error} retry={refetch} />
      {data?.length === 0 && (
        <section className="card stack empty"><UsersRound size={28} aria-hidden /><h2 className="h3">How it works</h2>
          <ol className="steps"><li>You enter their email and get a one-time code.</li><li>You send them the code yourself.</li><li>They sign in with that email, enter the code and choose what to share.</li></ol>
          <p className="muted small">Each of you has your own account. You can look, but not change anything of theirs.</p></section>
      )}
      {active.length > 0 && (
        <Stagger as="ul" className="columns">
          {active.map((link) => (
            <Item as="li" key={link.id} className="card stack" style={{ '--gap': '.7rem' }}>
              <Link className="row between relative" to={`/app/family/${link.id}`}><span className="row" style={{ '--gap': '.9rem', flexWrap: 'nowrap' }}><span className="round" aria-hidden>{properName(link.name).charAt(0)}</span><span><strong className="h3">{properName(link.name)}</strong><br /><span className="small muted">{link.relation}</span></span></span><ChevronRight aria-hidden /></Link>
              {!me.demo && <button className="link small" style={{ justifySelf: 'start' }} onClick={() => show({ manage: link })}>What they can see about me</button>}
            </Item>
          ))}
        </Stagger>
      )}
      {waiting.length > 0 && (
        <section className="stack"><h2 className="h2">Waiting for an answer</h2>
          <ul className="list">{waiting.map((link) => (
            <li key={link.id} className="entry"><div><strong>{link.email}</strong><p className="small muted">{link.relation} · {link.expired ? 'the code has expired, invite them again' : `code works until ${when(link.expires_at)}`}</p></div>
              <button className="btn quiet small-btn" disabled={change.isPending} onClick={() => change.mutate({ to: `/${link.id}`, method: 'DELETE' })}>Withdraw</button></li>
          ))}</ul></section>
      )}
      {!open && <ErrorNote error={change.error} />}
      <p className="small muted">To keep a single check to yourself, open it and turn on “Keep this check private”.</p>
      {open === 'invite' && <Invite onClose={close} />}
      {open === 'accept' && <Accept onClose={close} />}
      {open?.manage && <Manage link={open.manage} change={change} onClose={close} onRemove={() => show({ remove: open.manage })} />}
      {open?.remove && (
        <Confirm title={`Disconnect from ${properName(open.remove.name)}?`} action="Disconnect" busy={change.isPending} error={change.error} onClose={close}
          onConfirm={() => change.mutate({ to: `/${open.remove.id}`, method: 'DELETE' }, { onSuccess: close })}>
          Neither of you will see the other’s details any more, from this moment on.
        </Confirm>
      )}
    </div>
  )
}
