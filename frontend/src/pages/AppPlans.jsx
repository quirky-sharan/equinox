import { useSession } from '../lib/session'
import Plans from './Plans'

/** The diet and lifestyle library inside the app, with foods named for the person's own country. */
export default function AppPlans() {
  const { me } = useSession()
  return <Plans base="/app/diet" inApp home={me.country || ''} />
}
