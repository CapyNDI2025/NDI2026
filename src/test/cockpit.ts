import { screen, within } from '@testing-library/react'

/** Tuile de l'accueil du cockpit qui mène à `href` : un lien de l'application, qui reste dans la page (la barre commune recharge). */
export function axisLink(href: string): HTMLElement {
  const axes = within(screen.getByRole('region', { name: 'Les axes du sujet' }))
  return axes.getAllByRole('link').find((link) => link.getAttribute('href') === href) as HTMLElement
}
