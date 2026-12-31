import { Analytics } from '@vercel/analytics/react'
import { Component, Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { CookieNotice } from './components/Cookies'
import { BootShell } from './components/ui'
import { PAGES } from './lib/pages'

const Landing = lazy(() => import('./pages/Landing'))
const Legal = lazy(() => import('./pages/Legal'))
const Help = lazy(() => import('./pages/Help'))
const NotFound = lazy(() => import('./pages/NotFound'))
const SessionRoot = lazy(() => import('./lib/session'))
const Private = lazy(() => import('./lib/session').then((m) => ({ default: m.Private })))
const SignIn = lazy(() => import('./pages/SignIn'))
const Welcome = lazy(() => import('./pages/Welcome'))
const AppShell = lazy(() => import('./components/AppShell'))
const { Home, Check, Result, History, Appointments, Care, Trends, Profile, AppPlans, Medicines, Reminders, Tests, Family, Relative } =
  Object.fromEntries(Object.entries(PAGES).map(([name, load]) => [name, lazy(load)]))
const Plans = lazy(() => import('./pages/Plans'))

/**
 * Visitor counts (Vercel Web Analytics: no cookies, nothing stored about the person). Only the page type is sent:
 * no query strings, and no assessment, booking or family ids.
 */
const anonymous = (event) => {
  const url = new URL(event.url)
  url.search = ''
  url.pathname = url.pathname.replace(/^\/app\/(check|results|family)\/.+/, '/app/$1/[id]')
  return { ...event, url: url.toString() }
}

class Boundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="center-page">
        <h1 className="h2">This page <em>didn't load</em></h1>
        <p className="muted">Pulse may have just been updated. Reloading usually fixes it.</p>
        <button className="btn" onClick={() => location.reload()}>Reload</button>
        <p className="small muted">If you feel seriously unwell, call your local emergency number.</p>
      </main>
    )
  }
}

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => { if (!hash) window.scrollTo(0, 0) }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <Boundary>
      <ScrollToTop />
      <Suspense fallback={<BootShell />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/terms" element={<Legal doc="terms" />} />
          <Route path="/privacy" element={<Legal doc="privacy" />} />
          <Route path="/disclaimer" element={<Legal doc="disclaimer" />} />
          <Route path="/cookies" element={<Legal doc="cookies" />} />
          <Route path="/help" element={<Help />} />
          <Route path="/diet-and-lifestyle/:id?" element={<Plans base="/diet-and-lifestyle" />} />
          <Route element={<SessionRoot />}>
            <Route path="/sign-in" element={<SignIn />} />
            <Route path="/welcome" element={<Welcome />} />
            <Route element={<Private />}>
              <Route path="/app" element={<AppShell />}>
                <Route index element={<Home />} />
                <Route path="check/:id?" element={<Check />} />
                <Route path="results/:id" element={<Result />} />
                <Route path="history" element={<History />} />
                <Route path="appointments" element={<Appointments />} />
                <Route path="care" element={<Care />} />
                <Route path="trends" element={<Trends />} />
                <Route path="profile" element={<Profile />} />
                <Route path="diet/:id?" element={<AppPlans />} />
                <Route path="medicines" element={<Medicines />} />
                <Route path="reminders" element={<Reminders />} />
                <Route path="tests" element={<Tests />} />
                <Route path="family" element={<Family />} />
                <Route path="family/:id" element={<Relative />} />
                <Route path="family/:id/check/:check" element={<Relative />} />
              </Route>
            </Route>
          </Route>
          <Route path="/login" element={<Navigate to="/sign-in" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <CookieNotice />
      <Analytics beforeSend={anonymous} />
    </Boundary>
  )
}
