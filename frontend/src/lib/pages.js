/** Every signed-in page. Each loads on its own; AppShell fetches the rest while nothing else is going on. */
export const PAGES = {
  Home: () => import('../pages/Home'),
  Check: () => import('../pages/Check'),
  Result: () => import('../pages/Result'),
  Care: () => import('../pages/Care'),
  History: () => import('../pages/History'),
  Reminders: () => import('../pages/Reminders'),
  Appointments: () => import('../pages/Appointments'),
  Tests: () => import('../pages/Tests'),
  Family: () => import('../pages/Family'),
  Relative: () => import('../pages/Relative'),
  Profile: () => import('../pages/Profile'),
  AppPlans: () => import('../pages/AppPlans'),
  Medicines: () => import('../pages/Medicines'),
  Trends: () => import('../pages/Trends'),
}

/** One after another, so moving between pages never waits. Skipped for people saving data. */
export function fetchPagesQuietly() {
  if (navigator.connection?.saveData) return () => {}
  const waiting = Object.values(PAGES)
  const soon = window.requestIdleCallback || ((run) => setTimeout(run, 300))
  let stopped = false
  const next = () => {
    if (stopped || !waiting.length) return
    waiting.shift()().catch(() => {}).finally(() => soon(next))
  }
  const start = setTimeout(() => soon(next), 1500)
  return () => { stopped = true; clearTimeout(start) }
}
