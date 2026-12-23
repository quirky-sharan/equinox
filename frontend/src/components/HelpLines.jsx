import { ArrowUpRight, Phone } from 'lucide-react'
import { tel } from '../lib/format'

/** Who to call. `help` comes from the server and depends on the country. */
export function EmergencyCall({ help }) {
  return (
    <div className="stack" style={{ '--gap': '.5rem' }}>
      <a className="btn danger big" href={tel(help.emergency)}><Phone size={20} aria-hidden /> Call {help.emergency}</a>
      {!help.emergency_known && <p className="small muted">We don’t have a confirmed number for your country. 112 works from mobile phones in many places; use your local number if you know it.</p>}
    </div>
  )
}

export function CrisisCall({ help }) {
  return (
    <div className="row">
      {help.crisis_number && (
        <a className="btn big" href={tel(help.crisis_number)}><Phone size={20} aria-hidden /> {help.crisis_name}: {help.crisis_number}</a>
      )}
      <a className={`btn big ${help.crisis_number ? 'quiet' : ''}`} href={help.crisis_directory} target="_blank" rel="noreferrer">
        {help.crisis_number ? 'More helplines' : 'Find a free helpline'} <ArrowUpRight size={18} aria-hidden />
      </a>
    </div>
  )
}
