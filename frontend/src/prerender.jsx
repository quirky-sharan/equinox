// Build-time only: renders the public pages to HTML so search engines and link previews see real content.
// The browser then hydrates that HTML (see main.jsx). Never imported by the app itself.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { prerenderToNodeStream } from 'react-dom/static'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import App from './App'
import { BootShell, HOME_TITLE } from './components/ui'
import { COOKIES, DISCLAIMER, PRIVACY, TERMS } from './legal/content'

const HOME = 'Describe how you feel in your own words and language. Pulse, a free AI symptom checker, asks careful questions, explains what it could be with medical sources, and prepares a clear page for your doctor.'

/** Every page that should be found in search. file: where the HTML goes in dist. */
export const PAGES = [
  { path: '/', file: 'index.html', title: HOME_TITLE, description: HOME },
  { path: '/help', file: 'help.html', title: 'Urgent help · Pulse', description: 'Emergency and crisis line numbers for your country. If someone’s life could be at risk, call your local emergency number now.' },
  ...[['/disclaimer', DISCLAIMER], ['/terms', TERMS], ['/privacy', PRIVACY], ['/cookies', COOKIES]]
    .map(([path, doc]) => ({ path, file: `${path.slice(1)}.html`, title: `${doc.title} · Pulse`, description: doc.lead })),
  { path: '/404', file: '404.html', title: 'Page not found · Pulse', description: HOME, hidden: true },
]

/** What signed-in pages show until the app itself has loaded. */
export const boot = () => renderToStaticMarkup(<BootShell />)

export async function render(path) {
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <StaticRouter location={path}><App /></StaticRouter>
      </QueryClientProvider>
    </StrictMode>,
  )
  let html = ''
  for await (const chunk of prelude) html += chunk
  return html
}
