import { describe, expect, it } from 'vitest'

// Exercice d'andon (Jidoka) : cette branche n'est jamais fusionnée dans main.
// Son unique test échoue volontairement pour que l'usine qualité TPS enregistre
// un arrêt de ligne, puis le redémarrage au run vert suivant (résilience).
describe('andon drill', () => {
  it('arrête la ligne volontairement', () => {
    expect('ligne arrêtée').toBe('ligne en marche')
  })
})
