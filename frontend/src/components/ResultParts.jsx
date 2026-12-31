// The parts of a finished check. Used on the person's own result page and when a connected relative looks at it.
import * as m from 'framer-motion/m'
import { ArrowUpRight } from 'lucide-react'
import { URGENCY } from '../lib/format'
import { reportParts } from '../lib/report'
import { Item, Stagger } from './motion'

const FIT = { strong: [3, 'Fits well'], possible: [2, 'Could fit'], less_likely: [1, 'Less likely'] }

export function Verdict({ urgency, result }) {
  return (
    <m.section className={`verdict u-${urgency} no-print`} initial={{ opacity: 0, y: 18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}>
      <span className="pill">{URGENCY[urgency].label}</span>
      <h1 className="h1">{result.headline}</h1>
      <p className="lead">{result.explanation}</p>
      <p><strong>{result.who_to_see}</strong>{result.when_to_go && <>, {result.when_to_go.charAt(0).toLowerCase() + result.when_to_go.slice(1)}</>}</p>
    </m.section>
  )
}

export function Causes({ result }) {
  return (
    <section className="no-print">
      <h2 className="h2">What it could be</h2>
      <p className="muted">Things to raise with a doctor. This is not a diagnosis.</p>
      <Stagger as="ul" gap={0.08} delay={0.1}>
        {result.possibilities.map((p) => (
          <Item as="li" key={p.name} className="maybe">
            <div className="row between"><h3 className="h3">{p.name}</h3>
              <span className="row small" style={{ '--gap': '.6rem' }}><span className="fit" aria-hidden>{[1, 2, 3].map((n) => <i key={n} className={n <= FIT[p.fit][0] ? 'on' : ''} />)}</span>{FIT[p.fit][1]}</span></div>
            <p>{p.why}</p>
            {p.sources.length > 0
              ? <p className="row small" style={{ '--gap': '.2rem 1rem' }}>{p.sources.map((n) => result.sources[n - 1]).filter(Boolean).map((s) => <a key={s.url} className="link" href={s.url} target="_blank" rel="noreferrer">{s.publisher || 'MedlinePlus'}: {s.title} <ArrowUpRight size={13} style={{ display: 'inline' }} aria-hidden /></a>)}</p>
              : <p className="small muted">No source found for this one. Treat it with extra care.</p>}
          </Item>
        ))}
      </Stagger>
    </section>
  )
}

export function ToDo({ result, food = true }) {
  const list = (title, items) => items.length > 0 && <Item as="section" className="card"><h2 className="h3">{title}</h2><ul className="ticks">{items.map((item) => <li key={item}>{item}</li>)}</ul></Item>
  return (
    <Stagger className="columns no-print" gap={0.07}>
      {list('Get help sooner if', result.watch_for)}
      {list('What can help', result.do)}
      {list('Better to avoid', result.avoid)}
      {food && list('Food and drink', result.food_and_drink)}
      {result.profile_notes.length > 0 && <Item as="section" className="card"><h2 className="h3">Because of your profile</h2><ul className="ticks">{result.profile_notes.map((n) => <li key={n.title}><strong>{n.title}.</strong> {n.detail}</li>)}</ul></Item>}
    </Stagger>
  )
}

export function DoctorPage({ assessment, person }) {
  const { name, born, date, details, sections } = reportParts(assessment, person)
  return (
    <article className="paper" lang="en">
      <div className="watermark" aria-hidden>Pulse</div>
      <header className="row between" style={{ alignItems: 'end' }}>
        <div><h2 className="h2">Notes for my doctor</h2><p className="muted small">Prepared with Pulse, an AI tool. Not a diagnosis.</p></div>
        <p className="small">{date}</p>
      </header>
      <hr />
      <section className="stack" style={{ '--gap': '.6rem' }}>
        <p><strong>{name}</strong>{born && <>, born {born}</>}</p>
        <dl className="facts small">{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {!details.length && <p className="small muted">No health details added.</p>}
      </section>
      {sections.map(({ label, text, strong, talk, list }) => (
        <section key={label}>
          <p className="label" style={talk && { marginBottom: '.6rem' }}>{label}</p>
          {text && <p>{strong ? <strong>{text}</strong> : text}</p>}
          {talk && <dl className="talk">{talk.map(([question, answer], n) => <div key={n}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>}
          {list && <ol className="ticks">{list.map((item) => <li key={item}>{item}</li>)}</ol>}
        </section>
      ))}
    </article>
  )
}
