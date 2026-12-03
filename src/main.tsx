import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/tokens.css'
import App from './App.tsx'
import { createClient } from './features/account-lifecycle/create-client.ts'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root not found')
}

const client = await createClient({
  baseUrl: window.location.origin,
  fetchFn: globalThis.fetch.bind(globalThis),
  openEventSource: (url) => new EventSource(url),
  storage: () => window.localStorage,
  openChannel: (name) => new BroadcastChannel(name),
  ids: { next: () => crypto.randomUUID() },
  realNow: Date.now,
})

createRoot(rootElement).render(
  <StrictMode>
    <App client={client} />
  </StrictMode>,
)
