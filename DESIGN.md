# DESIGN.md — Charte Visuelle

Ce document définit l'identité visuelle du projet. Toutes les valeurs sont centralisées dans [`src/styles/tokens.css`](src/styles/tokens.css) et doivent être consommées exclusivement via des CSS Modules (`.module.css`).

## Principes fondamentaux

1. **Une seule couleur d'accent** : `--accent` (`#FF5500`) est réservé aux actions principales, états actifs et points d'attention critiques.
2. **Zéro dégradé générique** : Aucun dégradé violet/bleu ou effet "AI slop". Privilégier les surfaces unies sombres (`--bg`, `--surface`, `--surface-hover`) séparées par des bordures subtiles (`--border`).
3. **Ombres semi-transparentes subtiles** : Utiliser `--shadow-card` (`0 1px 2px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.06)`) pour détacher les cartes sans halo lourd.
4. **Titres serrés** : Les titres utilisent `--font-display` (`Space Grotesk`) avec un `letter-spacing` négatif léger (ex. `-0.02em` à `-0.03em`) et un `line-height` compact.
5. **Transitions fluides en `ease-out`** : Toutes les interactions utilisent `--ease-out` (`cubic-bezier(0.22, 1, 0.36, 1)`) avec des durées courtes (150ms–250ms).

## Tokens disponibles (`src/styles/tokens.css`)

### Couleurs
- `--bg`: `#0B0B0D` (fond principal)
- `--surface`: `#141418` (cartes, panneaux)
- `--surface-hover`: `#1C1C22` (état survolé)
- `--text`: `#F4F4F6` (texte principal)
- `--text-muted`: `#9A9AA6` (texte secondaire)
- `--accent`: `#FF5500` (accent unique)
- `--border`: `rgba(255, 255, 255, 0.08)` (séparateurs et contours)

### Typographie
- `--font-display`: `'Space Grotesk', sans-serif`
- `--font-body`: `'Inter', sans-serif`
- `--font-mono`: `'JetBrains Mono', monospace`

### Rayons, ombres & animation
- `--radius-sm`: `6px`
- `--radius-md`: `12px`
- `--shadow-card`: `0 1px 2px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.06)`
- `--ease-out`: `cubic-bezier(0.22, 1, 0.36, 1)`

### Palette Cockpit (sujet 2018 modernisé)
Les écrans du cockpit reprennent le PDF du sujet : bandeau `--cockpit-night`, blocs titres `--cockpit-teal` (texte `--cockpit-night` dessus), dunes `--cockpit-dunes` / `--cockpit-dune`, encart `--cockpit-cream`, typo `--cockpit-font` (pile arrondie système, aucune police téléchargée).
- Texte sur clair : `--cockpit-ink`, `--cockpit-ink-soft` ou `--cockpit-teal-ink` (≥ 4.5 sur blanc, crème et sable).
- Texte sur nuit : `--cockpit-on-dark`, `--cockpit-sand`, `--cockpit-moon` ou `--cockpit-teal` (≥ 6).
- `--cockpit-teal` et `--cockpit-dune` ne portent jamais de texte sur fond clair.
