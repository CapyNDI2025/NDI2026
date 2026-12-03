export function isAccessRoute(pathname: string): boolean {
  return pathname === '/acces' || pathname.startsWith('/acces/')
}
