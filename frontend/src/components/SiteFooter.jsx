import { Link } from 'react-router-dom'
import { Logo } from './ui'

const COLUMNS = [
  ['Pulse', [['Start a check', '/app/check'], ['Find care nearby', '/app/care'], ['Diet and lifestyle', '/diet-and-lifestyle'], ['Your profile', '/app/profile'], ['How it works', '/#how'], ['Questions', '/#questions']]],
  ['Safety and legal', [['Medical disclaimer', '/disclaimer'], ['Terms of use', '/terms'], ['Privacy policy', '/privacy'], ['Cookies', '/cookies']]],
  ['Get in touch', [['Email us', 'mailto:imsharansoni@gmail.com'], ['GitHub', 'https://github.com/quirky-sharan'], ['LinkedIn', 'https://www.linkedin.com/in/sharan-soni-/'], ['Instagram', 'https://www.instagram.com/quirky_sharan/']]],
]

export default function SiteFooter() {
  return (
    <footer className="foot no-print">
      <div className="wrap">
        <div className="foot-top">
          <div className="stack">
            <Logo />
            <p className="muted">Talk through how you feel, and walk into your appointment prepared.</p>
            <Link className="btn urgent" to="/help">Get urgent help</Link>
          </div>
          {COLUMNS.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <p className="label">{title}</p>
              <ul>
                {links.map(([label, to]) => (
                  <li key={to}>{to.startsWith('/') ? <Link to={to}>{label}</Link>
                    : <a href={to} target={to.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{label}</a>}</li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="foot-end small muted">
          <p>Pulse gives general health information made with AI. It does not diagnose, treat or replace a doctor. In an
            emergency, call your local emergency number. Health topics from MedlinePlus, National Library of Medicine, which does not endorse Pulse.</p>
          <p>© {new Date().getFullYear()} Pulse. Made in Ahmedabad by Sharan Soni and Devatman Pal.</p>
        </div>
      </div>
    </footer>
  )
}
