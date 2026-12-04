import { start } from './main.ts'
import { installShutdown } from './shutdown.ts'

export const server = await start(process.env)
installShutdown(process, server.close)
console.warn(`Serveur NDI 2026 prêt sur ${server.url}`)
