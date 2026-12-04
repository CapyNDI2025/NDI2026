# Politique de sécurité — NDI 2026

## Versions et dépendances surveillées
Ce dépôt suit les principes du **Toyota Production System (TPS)** appliqués à la sécurité logicielle :
- Audit automatique des dépendances en CI (`npm audit --audit-level=high`) et mises à jour via Dependabot.
- Règles de lint et d'analyse statique strictes (Oxlint + SonarCloud) interdisant les schémas à risque (`eval`, `dangerouslySetInnerHTML`, `Math.random()`, secrets dans le code).
- Conteneur de production Node non-root qui sert le front, l'API et le temps réel, avec en-têtes HTTP de sécurité (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), endpoint `/healthz` et données dans un volume.

## Signaler une vulnérabilité
- Ne jamais publier de secret, token (`SONAR_TOKEN`, PAT) ou faille exploitable dans une issue publique ou un commit.
- Signaler toute vulnérabilité directement aux mainteneurs du dépôt ou via GitHub *Private Vulnerability Reporting* (Security Advisories).
