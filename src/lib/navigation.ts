/** Marque les `popstate` émis par `navigateTo` : un vrai retour arrière porte l'état de l'historique, jamais ce symbole. */
const IN_APP = Symbol('navigation interne')

/** Navigation sans rechargement : `App` écoute `popstate` pour changer de page. Rien ne bouge si l'on est déjà sur `path`. */
export function navigateTo(path: string): void {
  if (path === window.location.pathname) return
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate', { state: IN_APP }))
}

/** Vrai pour une navigation de l'application ; faux pour un retour arrière ou avant du navigateur, qui garde sa position. */
export function isInAppNavigation(event: PopStateEvent): boolean {
  return event.state === IN_APP
}
