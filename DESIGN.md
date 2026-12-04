# DESIGN.md — Charte Visuelle

Ce document définit l'identité visuelle du projet. Toutes les valeurs sont centralisées dans [`src/styles/tokens.css`](src/styles/tokens.css) et doivent être consommées exclusivement via des CSS Modules (`.module.css`).

## Principes fondamentaux

> Charte historique (thème sombre, `Space Grotesk`) : elle ne vaut plus que pour Decathlon. Le reste du site suit la palette Cockpit ci-dessous, qui fait foi.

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

### Jetons Namib réaccordés sur le Cockpit
La palette Cockpit est la référence de tout le site. Les jetons `--namib-*` et `--pulse-*` « décoratifs » en sont des alias, donc un écran qui les consomme suit déjà le PDF :
- Surfaces : `--namib-bg` reste le blanc des cartes ; `--namib-surface` = fond sable doux de l'accueil (sable 30 % + blanc) ; `--namib-surface-strong` = sable 60 % ; `--pulse-clay` = `--cockpit-cream`.
- Texte : `--namib-ink` = `--cockpit-ink`, `--namib-ink-muted` = `--cockpit-ink-soft` (≥ 6 sur toutes ces surfaces).
- Bordures : `--namib-border` (encre 18 % sur crème, discrète) ; `--namib-border-strong` (3.1 sur blanc, contour de champ).
- Info et oasis passent en sarcelle : `--namib-blue` (sarcelle 70 %, graphisme 3.5 sur blanc, 5.1 sur l'écran de montre, texte encre dessus 4.6), `--namib-blue-ink` / `--namib-blue-dark` / `--pulse-oasis-dark` = `--cockpit-teal-ink`, `--pulse-oasis` (texte blanc dessus 4.9).
- `--pulse-dune` est tiré vers `--cockpit-dune` (texte blanc dessus 4.6) ; `--namib-shadow-card` = `--cockpit-shadow`.
- États inchangés en sens : vert OK, ambre vigilance, rouge alerte, avec leurs paires `-bg` / `-ink` (≥ 8). `--namib-red` est assombri pour porter un texte blanc (5.1). Les jetons de la montre (`--namib-watch-*`) ne bougent pas.

### Base globale (`src/index.css`)
Sélecteurs `:where()` à spécificité nulle : un module CSS l'emporte toujours.
- Police `--cockpit-font` pour le corps, les titres et les écrans `[data-theme='namib']` (via `--font-body` / `--font-display`).
- Liens `--cockpit-teal-ink` ; `::selection` sarcelle sous texte nuit (6.2).
- Focus : anneau double `--cockpit-teal-ink` (7.3 sur blanc) + liseré `--cockpit-cream` (14 sur nuit), lisible sur fond clair comme sur le bandeau.
- Fond de page `--cockpit-cream`, médias limités à 100 % de la largeur (aucun défilement horizontal de 360 à 1440 px).
