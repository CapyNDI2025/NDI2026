/** Navigation sans rechargement : `App` écoute `popstate` pour changer de page. Rien ne bouge si l'on est déjà sur `path`. */
export function navigateTo(path: string): void {
  if (path === window.location.pathname) return
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
