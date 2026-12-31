import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/instrument-sans/wght.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './styles/base.css'
import './styles/app.css'
import App from './App'

const queries = new QueryClient({
  defaultOptions: {
    // Say so at once when offline. The default holds requests back silently, which looks like endless thinking.
    mutations: { networkMode: 'always' },
    queries: {
      networkMode: 'always',
      staleTime: 30_000,
      retry: (count, error) => count < 2 && (!error.status || error.status >= 500) && error.status !== 503,
    },
  },
})

const tree = (
  <StrictMode>
    <QueryClientProvider client={queries}>
      <BrowserRouter><App /></BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
)

// Public pages arrive pre-rendered at build time (src/prerender.jsx): pick up that HTML instead of redrawing it.
const root = document.getElementById('root')
if (root.firstElementChild && !('boot' in root.dataset)) {
  root.dataset.hydrating = ''
  hydrateRoot(root, tree)
} else { // app.html holds only an outline of the app (BootShell), which the first real render replaces
  createRoot(root).render(tree)
}
