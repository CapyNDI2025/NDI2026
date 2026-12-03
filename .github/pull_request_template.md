## Description

<!-- Micro-incrément TPS : 1 PR = 1 seul sujet clair (< 300 lignes hors tests) -->

## Checklist Qualité TPS (Definition of Done)

- [ ] Branche courte issue de `main` à jour (aucun push direct sur `main`)
- [ ] Logique métier couverte par des tests unitaires (`*.test.ts(x)`)
- [ ] `npm run check` passe localement (lint strict, typecheck, tests + coverage ≥ 85 %, build)
- [ ] Aucun *Muda* (code mort, export inutilisé, `TODO`/`FIXME`, `console.log`, couleur hex en dur)
- [ ] Aucun Security Hotspot (`Math.random()`, `dangerouslySetInnerHTML`, secret hardcodé)
- [ ] Quality Gate **SonarCloud** et **CI** verts avant merge
