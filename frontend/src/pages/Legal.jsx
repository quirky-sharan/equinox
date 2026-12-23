import { Link } from 'react-router-dom'
import { CookieChoice } from '../components/Cookies'
import SiteFooter from '../components/SiteFooter'
import { SiteHeader, usePageTitle } from '../components/ui'
import { COOKIES, DISCLAIMER, PRIVACY, TERMS, UPDATED } from '../legal/content'

const DOCS = { terms: TERMS, privacy: PRIVACY, disclaimer: DISCLAIMER, cookies: COOKIES }

export default function Legal({ doc }) {
  const { title, lead, sections } = DOCS[doc]
  usePageTitle(title)
  return (
    <>
      <SiteHeader><Link className="wide-only" to="/disclaimer">Disclaimer</Link><Link className="wide-only" to="/terms">Terms</Link><Link className="wide-only" to="/privacy">Privacy</Link><Link className="wide-only" to="/cookies">Cookies</Link></SiteHeader>
      <main id="main" className="legal">
        <div className="stack">
          <h1 className="h1">{title}</h1>
          <p className="lead">{lead}</p>
          <p className="small muted">Last updated {UPDATED}</p>
        </div>
        {doc === 'cookies' && <div style={{ marginTop: '2rem' }}><CookieChoice /></div>}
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
