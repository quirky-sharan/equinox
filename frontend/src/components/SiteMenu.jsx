import { ArrowRight, House, LifeBuoy, MessageCircleQuestion, Route, Salad, ShieldCheck } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import Sheet, { SheetItem } from './Sheet'
import { Logo, ThemeButton } from './ui'

const LINKS = [
  ['/', House, 'Home'], ['/#how', Route, 'How it works'], ['/#safety', ShieldCheck, 'Safety'],
  ['/diet-and-lifestyle', Salad, 'Diet and lifestyle'], ['/#questions', MessageCircleQuestion, 'Questions'],
]

/** The public pages' menu on phones, where the header has room for the logo and one button only. */
export default function SiteMenu({ open, onClose, known }) {
  return (
    <Sheet open={open} onClose={onClose} label="Menu">
      <SheetItem><div className="row between"><Logo /><ThemeButton /></div></SheetItem>
      <nav aria-label="Menu" onClick={(e) => e.target.closest('a') && onClose()}>
        {LINKS.map(([to, Icon, label]) => {
          const Go = to.includes('#') ? Link : NavLink // a #section link is never "the page you are on"
          return <SheetItem key={to}><Go to={to} {...(Go === NavLink && { end: true })}><Icon size={21} aria-hidden /> {label}</Go></SheetItem>
        })}
        <SheetItem><hr /></SheetItem>
        <SheetItem><Link className="urgent" to="/help"><LifeBuoy size={21} aria-hidden /> Urgent help</Link></SheetItem>
        <SheetItem>
          <Link className="btn big block" to={known ? '/app' : '/sign-in?new=1'}>{known ? 'Open Pulse' : 'Start free'} <ArrowRight size={20} aria-hidden /></Link>
        </SheetItem>
        {!known && <SheetItem><Link className="btn quiet block" to="/sign-in">Sign in</Link></SheetItem>}
      </nav>
    </Sheet>
  )
}
