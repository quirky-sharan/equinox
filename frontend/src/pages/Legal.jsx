import { Link } from 'react-router-dom'
import { SiteFooter, SiteHeader, usePageTitle } from '../components/ui'
import { DISCLAIMER, PRIVACY, TERMS, UPDATED } from '../legal/content'

const DOCS = { terms: TERMS, privacy: PRIVACY, disclaimer: DISCLAIMER }

export default function Legal({ doc }) {
  const { title, lead, sections } = DOCS[doc]
  usePageTitle(title)
  return (
    <>
      <SiteHeader><Link className="wide-only" to="/disclaimer">Disclaimer</Link><Link className="wide-only" to="/terms">Terms</Link><Link className="wide-only" to="/privacy">Privacy</Link></SiteHeader>
      <main id="main" className="legal">
        <div className="stack">
          <h1 className="h1">{title}</h1>
          <p className="lead">{lead}</p>
          <p className="small muted">Last updated {UPDATED}</p>
        </div>
        {sections.map(([heading, parts]) => (
          <section key={heading}>
            <h2 className="h3">{heading}</h2>
            {parts.map((part, i) => Array.isArray(part)
              ? <ul key={i}>{part.map((item) => <li key={item}>{item}</li>)}</ul>
              : <p key={i}>{part}</p>)}
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  )
}
