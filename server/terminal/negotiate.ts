import type { IncomingHttpHeaders } from 'node:http'

const COMMAND_LINE_CLIENTS = /^(curl|wget|httpie|xh)\//i
/**
 * 42 caractères au plus, port compris, comme l'adresse publique du Funnel : la plus longue commande
 * (`…/aventurier/1234/journee`) tient alors en 80 colonnes, sans couper l'URL.
 */
const HOST_PATTERN = /^(?=.{1,42}$)[a-z0-9.-]+(:\d{1,5})?$/i
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/
const FALLBACK_SITE = 'http://localhost:8080'

/**
 * Un navigateur annonce toujours `text/html` : il garde le site. curl ou wget,
 * ou toute requête qui demande explicitement du texte, reçoit la version terminal.
 */
export function wantsTerminal(headers: IncomingHttpHeaders): boolean {
  const accept = (headers.accept ?? '').toLowerCase()
  if (accept.includes('text/html')) return false
  if (accept.includes('text/plain')) return true
  return COMMAND_LINE_CLIENTS.test(headers['user-agent'] ?? '')
}

function protocolOf(headers: IncomingHttpHeaders, host: string): string {
  const forwarded = String(headers['x-forwarded-proto'] ?? '').split(',', 1)[0]?.trim()
  if (forwarded === 'https' || forwarded === 'http') return forwarded
  return LOCAL_HOST.test(host) ? 'http' : 'https'
}

/** Adresse publique du site, réécrite dans les commandes à copier ; un hôte suspect est ignoré. */
export function siteUrl(headers: IncomingHttpHeaders): string {
  const host = headers.host ?? ''
  if (!HOST_PATTERN.test(host)) return FALLBACK_SITE
  return `${protocolOf(headers, host)}://${host.toLowerCase()}`
}
