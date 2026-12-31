import { Check } from 'lucide-react'
import * as m from 'framer-motion/m'
import { clock, dateOf, dosesOn } from '../lib/routine'

/** Today's medicines in order. With onTick they can be ticked off; without, it only shows how the day is going. */
export default function Today({ reminders, onTick, busy }) {
  const doses = dosesOn(reminders, dateOf())
  if (!doses.length) return <p className="muted">Nothing to take today.</p>
  return (
    <ul className="doses">
      {doses.map((d) => {
        const taken = d.state === 'taken'
        const what = <><span className="dose-time">{clock(d.time)}</span><span className="dose-what"><strong>{d.medicine}</strong>{d.note && <span className="small muted">{d.note}</span>}</span></>
        return (
          <li key={d.key} className={`dose ${d.state}`}>
            {onTick ? (
              <button type="button" role="checkbox" aria-checked={taken} disabled={busy} onClick={() => onTick(d, !taken)}>
                {what}
                <span className="tick" aria-hidden>{taken && <m.span initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 24 }}><Check size={18} strokeWidth={3} /></m.span>}</span>
              </button>
            ) : <div>{what}<span className={`pill ${taken ? 'u-self_care' : d.state === 'due' ? 'u-soon' : ''}`}>{taken ? 'Taken' : d.state === 'due' ? 'Not ticked yet' : 'Later'}</span></div>}
          </li>
        )
      })}
    </ul>
  )
}
