import { Link } from 'react-router-dom'
import { usePageTitle } from '../components/ui'

export default function NotFound() {
  usePageTitle('Page not found')
  return (
    <main className="center-page">
      <h1 className="h1">Nothing <em>here</em></h1>
      <p className="muted">This page doesn’t exist, or it has moved.</p>
      <Link className="btn" to="/">Go home</Link>
    </main>
  )
}
