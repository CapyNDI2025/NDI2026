import { start } from './main.ts'

export const server = await start(process.env)
console.warn(`Serveur NDI 2026 prêt sur ${server.url}`)
