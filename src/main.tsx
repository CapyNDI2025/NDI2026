import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/tokens.css'
import App from './App.tsx'
import { createHttpClient } from './features/account-lifecycle/client.ts'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root not found')
}

/** API servie par la même origine : proxy Vite en développement, serveur Node en production. */
const client = createHttpClient({
  baseUrl: '',
  fetchFn: globalThis.fetch.bind(globalThis),
  openEventSource: (url) => new EventSource(url),
})

createRoot(rootElement).render(
  <StrictMode>
    <App client={client} />
  </StrictMode>,
)
