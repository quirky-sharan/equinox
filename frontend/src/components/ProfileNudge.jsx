import { ArrowRight, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { profileProgress } from '../lib/profile'
import { useSession } from '../lib/session'

/** Shown across the app until the health details that sharpen the answers are filled in. */
export default function ProfileNudge() {
  const { done, total } = profileProgress(useSession().me.profile)
  if (done === total) return null
  return (
    <Link className="nudge no-print" to="/app/profile">
      <UserRound size={20} aria-hidden />
      <span><strong>Complete your profile for more accurate results.</strong> <span className="nudge-more">{done} of {total} details added. It takes about a minute.</span></span>
      <ArrowRight size={18} aria-hidden />
    </Link>
  )
}
