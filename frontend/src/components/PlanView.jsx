import { ArrowUpRight, Brain, ClipboardList, Dumbbell, Moon, PersonStanding, Repeat, ShieldCheck } from 'lucide-react'

const LEVELS = {
  severe: ['Severe', 'Avoid completely'],
  very_high: ['Very high', 'Avoid as much as you can'],
  high: ['High', 'Limit strictly'],
  moderate: ['Moderate', 'Keep portions small'],
}
const KINDS = {
  move: [Dumbbell, 'Exercise and movement'], protect: [ShieldCheck, 'Precautions'], position: [PersonStanding, 'Positions and posture'],
  habit: [Repeat, 'Daily habits'], sleep: [Moon, 'Sleep'], mind: [Brain, 'Stress and mind'], track: [ClipboardList, 'Keep track'],
}

function Food({ item }) {
  return (
    <li className="food">
      <div className="row between" style={{ '--gap': '.4rem 1rem' }}>
        <h4 className="h3">{item.name}</h4>
        {item.level && <span className={`pill harm-${item.level}`}>{LEVELS[item.level][0]} · {LEVELS[item.level][1].toLowerCase()}</span>}
      </div>
      <p>{item.why}</p>
      {item.amount && <p className="small"><strong>How much:</strong> {item.amount}</p>}
      {item.examples.length > 0 && (
        <ul className="eg" aria-label={`Everyday examples of ${item.name.toLowerCase()}`}>
          {item.examples.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
    </li>
  )
}

/** A diet and lifestyle plan: food by level of harm with everyday local examples, myths, routine and habits. */
export default function PlanView({ plan, heading = 'h2', children }) {
  const Heading = heading
  const groups = Object.entries(KINDS).map(([kind, meta]) => [meta, plan.lifestyle.filter((i) => i.kind === kind)]).filter(([, items]) => items.length)
  return (
    <article className="plan stack" style={{ '--gap': 'clamp(1.5rem, 3vw, 2.25rem)' }}>
      <header className="stack" style={{ '--gap': '.7rem' }}>
        <Heading className={heading === 'h1' ? 'h1' : 'h2'}>{plan.title}</Heading>
        <p className="lead">{plan.intro}</p>
        {plan.note && <p className="note">{plan.note}</p>}
        {!plan.reviewed && <p className="note">Written by AI for this condition, not from our reviewed library. Check it with a doctor or dietitian before making big changes.</p>}
        <div className="row small muted" style={{ '--gap': '.5rem 1rem' }}>
          <span>{plan.region ? <>Foods named for <strong>{plan.region}</strong>.</> : 'Foods named for anywhere in the world.'}</span>
          {plan.allergy_filtered && <span>Foods matching your listed allergies are hidden.</span>}
          {children}
        </div>
      </header>

      {plan.avoid.length > 0 && (
        <section className="stack">
          <h3 className="h2">Foods to <em>avoid or limit</em></h3>
          <ul className="legend small" aria-label="What the levels mean">
            {Object.entries(LEVELS).map(([key, [name, meaning]]) => <li key={key}><span className={`pill harm-${key}`}>{name}</span> {meaning}</li>)}
          </ul>
          <ul className="foods">{plan.avoid.map((item, i) => <Food key={`${i}${item.name}`} item={item} />)}</ul>
        </section>
      )}

      {plan.eat.length > 0 && (
        <section className="stack">
          <h3 className="h2">Foods that <em>help</em></h3>
          <ul className="foods good">{plan.eat.map((item, i) => <Food key={`${i}${item.name}`} item={item} />)}</ul>
        </section>
      )}

      {plan.myths.length > 0 && (
        <section className="stack">
          <h3 className="h2">Common <em>myths</em></h3>
          <ul className="myths">
            {plan.myths.map((m) => (
              <li key={m.myth} className="card"><p className="label">You may hear</p><p className="myth">{m.myth}</p><p className="label">What the evidence says</p><p>{m.fact}</p></li>
            ))}
          </ul>
        </section>
      )}

      {plan.day.length > 0 && (
        <section className="stack">
          <h3 className="h2">A simple <em>daily routine</em></h3>
          <ol className="day">
            {plan.day.map((step, i) => (
              <li key={`${i}${step.when}`}><span className="label">{step.when}</span>
                <p>{step.what}{step.examples.length > 0 && <span className="muted"> For example: {step.examples.join(', ')}.</span>}</p></li>
            ))}
          </ol>
        </section>
      )}

      {groups.length > 0 && (
        <section className="stack">
          <h3 className="h2">Lifestyle and <em>precautions</em></h3>
          <div className="columns">
            {groups.map(([[Icon, title], items]) => (
              <section key={title} className="card habit">
                <h4 className="h3 row" style={{ '--gap': '.6rem' }}><Icon size={20} aria-hidden /> {title}</h4>
                <ul className="ticks">{items.map((i) => <li key={i.title}><strong>{i.title}.</strong> {i.detail}</li>)}</ul>
              </section>
            ))}
          </div>
        </section>
      )}

      {plan.doctor.length > 0 && (
        <section className="card stack">
          <h3 className="h3">See a doctor if</h3>
          <ul className="ticks">{plan.doctor.map((d) => <li key={d}>{d}</li>)}</ul>
        </section>
      )}

      <footer className="stack small muted" style={{ '--gap': '.5rem' }}>
        {plan.sources.length > 0 && (
          <p className="row" style={{ '--gap': '.2rem 1rem' }}>
            <span>Based on:</span>
            {plan.sources.map((s) => <a key={s.url} className="link" href={s.url} target="_blank" rel="noreferrer">{s.publisher}: {s.title} <ArrowUpRight size={13} style={{ display: 'inline' }} aria-hidden /></a>)}
          </p>
        )}
        <p>General guidance, not a personal diet plan. If you have more than one condition, are pregnant, have a food allergy or take regular medicines, check changes with your doctor or a dietitian. Never stop a prescribed medicine on your own.</p>
      </footer>
    </article>
  )
}
