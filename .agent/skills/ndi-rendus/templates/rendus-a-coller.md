# NDI {{ANNÉE}} : textes à coller dans les formulaires de rendu

<!-- Gabarit du skill ndi-rendus. Copier HORS DÉPÔT, puis remplacer chaque {{…}}. -->

Équipe **{{ÉQUIPE}}**. Date limite : **{{DATE_LIMITE}}**.

Relevé du {{DATE_HEURE}} :
- `origin/main` : `{{SHA_MAIN}}` ;
- révision en ligne (`/api/health`) : `{{REVISION_EN_LIGNE}}` ;
- formulaires lus par {{QUI}} le {{QUAND}}, ou `[À CONFIRMER : formulaires de rendu non lus]`.

> **Règles.**
> - Chaque phrase décrit un fait vérifié dans le code de `main`, sur le site en ligne ou dans une page `docs/defis/` à jour. Ne jamais inventer une fonctionnalité.
> - Ce qui n'est pas vérifié est marqué `[À CONFIRMER : <quoi vérifier>]`. Cela vaut aussi pour une PR qui n'est pas encore en ligne.
> - Un humain relit, colle et soumet : l'agent ne soumet rien.

## Liens communs

| Quoi | Valeur à coller |
|---|---|
| Site public | {{URL}}/ |
| Commande du jury curl | `curl -sL --max-time 10 {{URL}}/` |
| Dépôt | https://github.com/CapyNDI2025/NDI2026 |
| README | https://github.com/CapyNDI2025/NDI2026#readme |
| Pages de rendu | https://github.com/CapyNDI2025/NDI2026/tree/main/docs/defis |

Comptes de démo, sans mot de passe : sur `/acces`, écran « Connexion », on choisit son nom. Reprendre la liste du README (« Comptes de démo »), à jour : {{COMPTES}}

## Avant de soumettre

Ces cases correspondent à la section 1 du skill.

- [ ] La `revision` en ligne commence par le sha de `origin/main` : {{RÉSULTAT}}
- [ ] `curl -sL --max-time 10 {{URL}}/` renvoie `200 text/plain`, ≤ 80 colonnes, sans HTML, en moins de 10 s, **depuis un autre réseau**. La même URL ouverte dans un navigateur affiche le site normal.
- [ ] Les écrans `/`, `/voyage`, `/montre`, `/hq`, `/acces`, `/decathlon` et `/log` répondent `200`. Camille Durand et Léa Martin ouvrent leur session.
- [ ] La Quality Gate de `main` est `OK`, la CI de `main` est verte, `main` est gelée et la version en ligne est figée.
- [ ] Le sujet 2018 est choisi sur la page de l'équipe (éliminatoire sinon).
- [ ] Les champs de chaque formulaire ont été lus, et chaque forme ci-dessous est confirmée.
- [ ] Chaque lien vers `docs/defis/` répond `200` sur GitHub.
- [ ] La vidéo Jour 1 dure moins de 2 min, et son format et sa taille sont acceptés par le formulaire.

---

## 1. Sujet national (2018 : l'explorateur en conditions extrêmes)

- **Forme du rendu** : {{FORME}} `[À CONFIRMER]`
- **Source** : `docs/defis/sujet-national.md`
- **URL** : {{URL}}/
- **Dépôt** : https://github.com/CapyNDI2025/NDI2026

**Description** ({{N}} caractères ; longueur demandée : {{LONGUEUR}}) :

> {{TEXTE}}

Vérifié : {{PREUVES}}. Reste à confirmer : {{À_CONFIRMER}}.

---

## 2. Développez façon TPS (Toyota)

- **Forme du rendu** : évaluation automatique de `main`. Si le formulaire a un champ, remplir le texte ci-dessous. `[À CONFIRMER]`
- **Source** : `docs/defis/tps-toyota.md`, `KAIZEN.md`
- **Dépôt** : https://github.com/CapyNDI2025/NDI2026
- **Classement** : https://haingue.github.io/nuitdelinfo2026/

**Texte, si un champ existe** ({{N}} caractères) :

> {{TEXTE}}

---

## 3. curl-moi ça (Othila Academy)

- **Forme du rendu** : {{FORME}} `[À CONFIRMER]`
- **Source** : `docs/defis/curl-moi-ca.md`. L'accueil curl fait foi pour la liste des commandes.
- **URL** : {{URL}}/
- **Commande du jury** : `curl -sL --max-time 10 {{URL}}/`

**Texte** ({{N}} caractères ; longueur demandée : {{LONGUEUR}}) :

> {{TEXTE}}

Écrans et écritures cités, vérifiés en GET (les POST sont vérifiés en local, pas sur l'instance publique) : {{PREUVES}}.

---

## 4. Ctrl+Alt+Lab (myDiL)

- **Forme du rendu** : lien vers la page, plus 2 à 3 phrases. {{FORME}} `[À CONFIRMER]`
- **Source** : `docs/defis/ctrl-alt-lab.md`, section « Texte de présentation »
- **Lien** : {{URL}}/montre

**Présentation** ({{NB_PHRASES}} phrases, {{N}} caractères) :

> {{TEXTE}}

---

## 5. Description Produit Caméléon (Decathlon Digital)

- **Forme du rendu** : URL hébergée, dépôt Git et README détaillé. {{FORME}} `[À CONFIRMER]`
- **Source** : `docs/defis/decathlon-cameleon.md`
- **URL** : {{URL}}/decathlon
- **Dépôt** : https://github.com/CapyNDI2025/NDI2026
- **README détaillé** : https://github.com/CapyNDI2025/NDI2026/blob/main/docs/defis/decathlon-cameleon.md

**Texte, si un champ existe** ({{N}} caractères) :

> {{TEXTE}}

---

## 6. Jour 1 → Dernier jour (FläktGroup)

- **Forme du rendu** : vidéo ou GIF de 2 min maximum, lien, 2 comptes de test (utilisateur et admin) et un paragraphe sur les choix. {{FORME}} `[À CONFIRMER]`
- **Source** : `docs/defis/jour1-dernier-jour.md`
- **Lien** : {{URL}}/acces

**Vidéo** : {{CHEMIN_HORS_DÉPÔT}}. Durée {{DURÉE}}, format {{FORMAT}}, taille {{TAILLE}}, version filmée `{{SHA_FILMÉ}}`. Voir la section 3 du skill. Format accepté par le formulaire : `[À CONFIRMER]`.

**Comptes de test** :

> {{COMPTES_TEST}}

**Choix de conception** ({{N}} caractères ; longueur demandée : {{LONGUEUR}}) :

> {{TEXTE}}
