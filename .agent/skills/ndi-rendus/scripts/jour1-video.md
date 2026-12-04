# Vidéo « Jour 1 → Dernier jour » : la régénérer

Procédure et scripts de la vidéo de démonstration du défi FläktGroup (2 min maximum). Le résultat est un écran scindé en deux : à gauche, un futur membre fait sa demande ; à droite, le QG (Camille Durand) la traite. Le scénario va de la demande jusqu'à la purge des données.

- **Outils** : Docker, le MCP Playwright et GStreamer. Ni ffmpeg, ni téléchargement.
- **Dépôt** : les scripts sont en Markdown pour que SonarCloud et Oxlint ne les analysent pas comme du code du dépôt. On les extrait avant usage (étape 2).
- **Dernière prise vérifiée de bout en bout** : commit `470f5ec` de `main`, le 4 décembre 2026, en 1 min 46 s (1 061 images ; selon la charge, une prise laisse de zéro à une dizaine de trous à combler). Si l'interface a changé depuis, les sélecteurs sont peut-être à ajuster (voir « Si une étape échoue »).

## 1. Servir le commit à filmer, avec une base neuve

L'image de dev `ndi2026-web` (construite par `docker compose`) contient déjà les dépendances, donc rien n'est téléchargé. Le conteneur reproduit l'étape finale de `Dockerfile.prod` : build, puis `node server/index.ts`. La base SQLite est créée neuve dans le conteneur, et disparaît avec lui.

```bash
REPO=$(git rev-parse --show-toplevel); VID="$(dirname "$REPO")/ndi-video"
git -C "$REPO" fetch origin
git -C "$REPO" worktree add --detach "$VID" origin/main     # ou le sha à filmer
cd "$VID"
docker run --rm -d --name ndi-video -p 127.0.0.1:5202:8080 -v "$PWD:/src:ro" \
  -e PORT=8080 -e APP_REVISION="$(git rev-parse --short HEAD)" ndi2026-web \
  sh -c 'cp -r /src/. /app/ && npm run build >/tmp/build.log 2>&1 && exec node --disable-warning=ExperimentalWarning server/index.ts'
until curl -sf http://127.0.0.1:5202/api/health; do sleep 3; done; echo    # la révision filmée
```

Les deux moitiés de l'écran utilisent deux origines, `127.0.0.1:5202` (membre) et `localhost:5202` (QG), pour avoir deux sessions distinctes. Si `localhost` ne répond pas (IPv6), publier avec `-p 5202:8080`.

## 2. Extraire les scripts

Le MCP Playwright ne lit que sous `~` et `~/.playwright-mcp/`. Depuis la racine du dépôt :

```bash
SRC=.agent/skills/ndi-rendus/scripts/jour1-video.md
DIR="$HOME/.playwright-mcp/jour1-video"; mkdir -p "$DIR/frames"; rm -f "$DIR"/frames/*.jpg
awk '/^```js reset\.js$/{f=1;next} /^```$/{f=0} f' "$SRC" > "$DIR/reset.js"
awk '/^```js jour1-video\.js$/{f=1;next} /^```$/{f=0} f' "$SRC" | sed "s#__FRAMES_DIR__#$DIR/frames/#" > "$DIR/jour1-video.js"
grep -n "const PORT\|const FRAMES_DIR" "$DIR"/*.js
```

## 3. Prise de vue

Avec l'outil `browser_run_code_unsafe` du MCP Playwright, paramètre `filename` (chemin absolu) :

Avant **chaque** prise, vider le dossier des images (`rm -f "$DIR"/frames/*.jpg`) : sinon, une prise plus courte garde en fin de vidéo les dernières images de la précédente.

1. **`$DIR/reset.js`** : « Réinitialiser la démo » en tant que Camille Durand. Inutile sur une base neuve, mais indispensable avant de refaire une prise.
2. **`$DIR/jour1-video.js`** : il joue le scénario et capture une image JPEG toutes les 100 ms dans `$DIR/frames/`.
   - Le script renvoie un objet JSON.
   - `err` doit être absent.
   - `tl` donne le minutage des légendes.
   - `focusCheck` doit finir par `focus-visible=true`.
   - `guideState` doit valoir « 3 étapes sur 4 terminées ».
   - `duration` doit rester sous 120 s.

Le scénario calcule lui-même les dates à partir du jour de la prise :
- mission de J+10 à J+86 ;
- fermeture à J+4 (le minimum est de 3 jours) ;
- purge un an après la fermeture.

## 4. Assemblage en WebM

Chaque image porte le numéro de son créneau de 100 ms. Une capture lente laisse donc un trou, et `multifilesrc` s'arrête au premier fichier manquant : on comble chaque trou avec l'image précédente.

```bash
cd "$DIR"
last=$(ls frames | sort | tail -1 | tr -dc 0-9); last=$((10#$last)); prev=""
for i in $(seq 0 "$last"); do
  f=$(printf 'frames/f%05d.jpg' "$i")
  if [[ -f $f ]]; then prev=$f; elif [[ -n $prev ]]; then cp "$prev" "$f"; fi
done
gst-launch-1.0 -q multifilesrc location=frames/f%05d.jpg index=0 caps="image/jpeg,framerate=10/1" \
  ! jpegdec ! videoconvert ! vp8enc deadline=1 target-bitrate=1500000 ! webmmux ! filesink location=jour1-dernier-jour.webm
gst-discoverer-1.0 jour1-dernier-jour.webm | grep -i 'duration\|width\|height'    # < 0:02:00, 1280 x 720
```

Ensuite :
1. Regarder quelques images (`frames/f00450.jpg`, par exemple) pour vérifier les légendes et la lisibilité.
2. Arrêter le serveur et retirer le worktree : `docker stop ndi-video && git -C "$REPO" worktree remove "$VID"`.
3. Rédiger, hors dépôt, une fiche de déroulé à partir de `tl` : version filmée, durée, minutage, limites.
4. Garder la vidéo **hors dépôt**.

Pour un `.mp4` (GStreamer n'a pas toujours d'encodeur H.264), sur une machine qui a ffmpeg :

```bash
ffmpeg -i jour1-dernier-jour.webm -c:v libx264 -pix_fmt yuv420p jour1-dernier-jour.mp4
```

## Si une étape échoue

- **Un libellé a changé** : `err` nomme le sélecteur qui attend. Retrouver le libellé actuel avec `git grep -n '<libellé>' -- src/features/account-lifecycle`, corriger le script, puis refaire `reset.js` et la prise.
- **Les clics passent par `tap()`** (`el.click()` dans la page). Les clics souris de Playwright tombent à côté dans une iframe mise à l'échelle, que ce soit par `zoom` ou par `transform`. La pastille orange est déplacée par le script : ce n'est pas la vraie souris.
- **La saisie passe par `pressSequentially`** sur le champ. `keyboard.type` peut écrire dans l'autre iframe.
- **Le harnais assouplit les en-têtes de `/acces`**, pour la prise de vue seulement : il retire `X-Frame-Options` et `frame-ancestors`, et ajoute `'unsafe-inline'` à `style-src` pour que son `<style>` s'applique (la CSP l'ignorerait sans rien dire). L'application n'est pas modifiée.
- **Un titre passe sous l'en-tête du cockpit** : le harnais rend cet en-tête statique (`header[class*="header"]`, `position: static`). Si la classe de l'en-tête change (`src/components/AppShell.module.css`), adapter ce sélecteur.
- **Limites connues** : 10 images par seconde, pas de son, chaque moitié de l'écran à 80 %. Le bandeau de légende et la pastille viennent du montage, pas de l'application.

## Scripts

### `reset.js`

```js reset.js
async (page) => {
  // À ADAPTER : port publié par le conteneur de démo.
  const PORT = 5202;
  const ctx = await page.context().browser().newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  try {
    await p.goto(`http://127.0.0.1:${PORT}/acces`);
    await p.getByRole('button', { name: /Camille Durand/ }).click();
    await p.getByRole('button', { name: 'Réinitialiser la démo' }).click();
    await p.getByRole('button', { name: 'Confirmer la réinitialisation' }).click();
    await p.waitForTimeout(800);
    return (await p.getByRole('region', { name: 'File des demandes' }).ariaSnapshot()).slice(0, 600);
  } finally {
    await ctx.close();
  }
}
```

### `jour1-video.js`

```js jour1-video.js
async (page) => {
  // ---- À ADAPTER -----------------------------------------------------------
  const PORT = 5202; // port publié par le conteneur de démo
  const FRAMES_DIR = '__FRAMES_DIR__'; // chemin ABSOLU, vide, terminé par « / »
  const SLOT = 100; // une capture toutes les 100 ms : 10 images/s
  // ---------------------------------------------------------------------------
  const MEMBER = `http://127.0.0.1:${PORT}/acces`; // deux origines distinctes :
  const HQ = `http://localhost:${PORT}/acces`; // une session (sessionStorage) par moitié d'écran
  const DAY = 86_400_000;
  const iso = (d) => d.toISOString().slice(0, 10);
  const longFr = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
  const now = Date.now();
  const missionStart = iso(new Date(now + 10 * DAY));
  const missionEnd = iso(new Date(now + 86 * DAY));
  const closing = new Date(now + 4 * DAY); // J+4 : la fermeture exige au moins 3 jours
  const purge = new Date(closing);
  purge.setFullYear(purge.getFullYear() + 1); // conservation « Longue : 1 an »

  // Écran scindé : deux iframes de l'application, sous-titres et pastille de souris.
  const setupSplit = async (ctx, host) => {
    // Pour la prise de vue seulement : sur /acces, autorise l'iframe et le <style> injecté plus bas
    // (X-Frame-Options retiré, frame-ancestors retiré, 'unsafe-inline' ajouté à style-src).
    await ctx.route(new RegExp(`:${PORT}/acces(\\?.*)?$`), async (route) => {
      const resp = await route.fetch();
      const headers = { ...resp.headers() };
      delete headers['x-frame-options'];
      if (headers['content-security-policy']) {
        headers['content-security-policy'] = headers['content-security-policy']
          .replace(/frame-ancestors[^;]*;?/, '')
          .replace("style-src 'self'", "style-src 'self' 'unsafe-inline'");
      }
      await route.fulfill({ response: resp, headers });
    });
    await ctx.addInitScript(() => {
      if (window.top === window) return;
      const add = () => {
        const st = document.createElement('style');
        // L'en-tête collant du cockpit défile avec la page : sinon il masque le haut des sections révélées.
        st.textContent = 'html{background-color:var(--cockpit-night,#121929) !important}header[class*="header"]{position:static !important}';
        document.documentElement.appendChild(st);
        const c = document.createElement('div');
        c.id = '__cursor';
        c.style.cssText = 'position:fixed;left:-50px;top:-50px;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(234,88,12,.45);border:2px solid #ea580c;z-index:2147483647;pointer-events:none;transition:left .35s,top .35s,transform .15s';
        document.documentElement.appendChild(c);
      };
      if (document.documentElement) add(); else document.addEventListener('DOMContentLoaded', add);
    });
    // Chaque moitié affiche l'application à 80 % par un transform sur l'iframe.
    const SCALE = 0.8, W = 640, H = 720 - 40 - 64;
    await host.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      html,body{margin:0;background:#0f1b2d;font-family:system-ui,sans-serif;overflow:hidden}
      #top{height:40px;display:flex;color:#fff;font-size:17px;font-weight:600}
      #top div{flex:1;display:flex;align-items:center;justify-content:center;gap:8px}
      #top .m{background:#1c5400}#top .q{background:#1e3a8a}
      #panes{display:flex;height:${H}px}
      .pane{width:${W}px;height:${H}px;overflow:hidden;position:relative;background:#fff}
      .pane+.pane{border-left:3px solid #0f1b2d}
      iframe{border:0;width:${W / SCALE}px;height:${H / SCALE}px;transform:scale(${SCALE});transform-origin:0 0}
      #cap{height:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-size:22px;font-weight:600;padding:0 24px;text-align:center;background:#0f1b2d}
      #cap small{display:block;margin-top:2px;font-size:16px;font-weight:400;opacity:.85}
    </style></head><body>
    <div id="top"><div class="m" id="lm">Membre (onglet 1)</div><div class="q" id="lq">QG (onglet 2)</div></div>
    <div id="panes"><div class="pane"><iframe id="member" src="${MEMBER}"></iframe></div><div class="pane"><iframe id="hq" src="${HQ}"></iframe></div></div>
    <div id="cap"><span id="capt">Jour 1 → Dernier jour</span><small id="caps"></small></div></body></html>`);
    const m = host.frameLocator('#member'), q = host.frameLocator('#hq');
    await m.getByRole('heading', { name: 'Connexion' }).waitFor();
    await q.getByRole('heading', { name: 'Connexion' }).waitFor();
    return { m, q };
  };
  const cap = (host, title, sub) => host.evaluate(([t, s]) => {
    document.getElementById('capt').textContent = t;
    document.getElementById('caps').textContent = s;
  }, [title, sub || '']);
  const labels = (host, lm, lq) => host.evaluate(([a, b]) => {
    document.getElementById('lm').textContent = a;
    document.getElementById('lq').textContent = b;
  }, [lm, lq]);

  const ctx = await page.context().browser().newContext({ viewport: { width: 1280, height: 720 }, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  const p = await ctx.newPage();
  const out = { tl: [] };
  let stop = false, frames = 0, t0 = 0, loop;
  const sleep = (ms) => p.waitForTimeout(ms);
  const mark = async (title, sub) => { out.tl.push([((Date.now() - t0) / 1000).toFixed(1), title + (sub ? ' | ' + sub : '')]); await cap(p, title, sub); };
  const reveal = async (loc, block = 'center') => { await loc.evaluate((el, b) => el.scrollIntoView({ behavior: 'smooth', block: b }), block); await sleep(700); };
  // Clic déterministe : la pastille glisse sur l'élément, puis el.click() dans la page.
  // Les clics souris de Playwright tombent à côté dans une iframe mise à l'échelle (zoom ou transform).
  const tap = async (loc) => {
    await loc.evaluate((el) => {
      const r = el.getBoundingClientRect(), c = document.getElementById('__cursor');
      if (c) { c.style.left = (r.left + r.width / 2) + 'px'; c.style.top = (r.top + r.height / 2) + 'px'; }
    });
    await sleep(400);
    await loc.evaluate((el) => {
      const c = document.getElementById('__cursor');
      if (c) { c.style.transform = 'scale(.6)'; setTimeout(() => { c.style.transform = 'scale(1)'; }, 150); }
      el.click();
    });
  };
  // Centre l'élément dans sa moitié d'écran avant de cliquer : le geste reste visible dans la vidéo.
  const act = async (loc) => { await reveal(loc, 'center'); await tap(loc); };
  try {
    const { m, q } = await setupSplit(ctx, p);
    await labels(p, 'Onglet 1 : futur membre (Yanis)', 'Onglet 2 : QG (Camille Durand, admin)');
    await cap(p, 'Jour 1 → Dernier jour', 'Le cycle de vie d’un compte, de la demande à la purge des données');
    t0 = Date.now();
    // Capture continue : chaque image porte le numéro de son créneau de 100 ms (des trous sont possibles).
    loop = (async () => {
      while (!stop) {
        const slot = Math.round((Date.now() - t0) / SLOT);
        await p.screenshot({ path: FRAMES_DIR + 'f' + String(slot).padStart(5, '0') + '.jpg', type: 'jpeg', quality: 88, caret: 'initial' });
        frames++;
        const wait = (slot + 1) * SLOT - (Date.now() - t0);
        if (wait > 0) await p.waitForTimeout(wait);
      }
    })();
    // A. Intro
    await mark('Jour 1 → Dernier jour', 'Deux onglets sur le même serveur : à gauche un futur membre, à droite le QG');
    await sleep(4500);
    await mark('Connexion de démonstration, sans mot de passe', 'Le QG ouvre la session de Camille Durand (administration)');
    await sleep(900);
    await tap(q.getByRole('button', { name: /Camille Durand/ }));
    await sleep(2000);
    // B. Demande en 3 étapes
    await mark('1. Demande d’accès en 3 étapes', 'Chaque étape est validée : les erreurs sont listées et reliées aux champs');
    await tap(m.getByRole('button', { name: 'Demander un accès' }));
    await sleep(900);
    await tap(m.getByRole('button', { name: 'Suivant' }));
    await sleep(3000);
    await m.getByLabel(/Nom complet/).pressSequentially('Yanis Benali', { delay: 35 });
    await p.keyboard.press('Tab');
    await p.keyboard.type('yanis.benali@expedition.example', { delay: 15 });
    await sleep(400);
    await p.keyboard.press('Enter');
    await sleep(900);
    await m.getByLabel(/Rôle dans/).selectOption('logistician');
    await sleep(300);
    await m.getByLabel(/Début de mission/).fill(missionStart);
    await m.getByLabel(/Fin de mission/).fill(missionEnd);
    await sleep(1500);
    await tap(m.getByRole('button', { name: 'Suivant' }));
    await sleep(700);
    await reveal(q.getByRole('region', { name: /^À traiter/ }), 'start');
    await tap(m.getByLabel('Balise GPS de détresse'));
    await tap(m.getByLabel('Téléphone satellite'));
    await m.getByLabel(/Motivation/).pressSequentially('Coordonner le ravitaillement des bases avancées du Namib.', { delay: 12 });
    await sleep(1000);
    await tap(m.getByRole('button', { name: 'Envoyer la demande' }));
    await q.getByRole('region', { name: 'File des demandes' }).getByRole('button', { name: /Yanis Benali/ }).waitFor();
    await mark('Demande envoyée : accusé de réception', 'Côté QG, la demande arrive dans la file en temps réel (SSE), sans recharger');
    await sleep(3500);
    await tap(m.getByRole('button', { name: 'Suivre ma demande' }));
    await sleep(600);
    await reveal(m.getByRole('complementary', { name: 'Notifications' }), 'start');
    await sleep(3000);
    // C. Prise en charge
    const track = m.getByRole('region', { name: 'Suivi de ma demande' });
    await reveal(track, 'center');
    await mark('2. Le QG prend la demande en charge', 'Le suivi du membre passe à « En cours d’examen » sans recharger la page');
    await tap(q.getByRole('region', { name: 'File des demandes' }).getByRole('button', { name: /Yanis Benali/ }));
    await sleep(900);
    await act(q.getByRole('button', { name: 'Prendre en charge' }));
    await track.getByText("En cours d'examen").first().waitFor();
    await sleep(3500);
    // D. Pause
    await mark('3. Mise en pause, motif obligatoire', 'Le membre lit le motif : « en pause, reprise possible »');
    await act(q.getByRole('button', { name: 'Mettre en pause' }));
    await sleep(600);
    // pressSequentially focalise le champ lui-même : keyboard.type peut viser l'autre iframe.
    await q.getByRole('textbox', { name: 'Motif de la mise en pause' }).pressSequentially('Matériel indisponible : balise GPS en rupture', { delay: 14 });
    await sleep(400);
    await act(q.getByRole('button', { name: 'Confirmer' }));
    await track.getByText(/Motif : Matériel indisponible/).first().waitFor();
    await sleep(4500);
    // E. Reprise + validation
    await mark('4. Reprise, puis validation', 'La reprise ne perd rien : l’historique garde la prise en charge, la pause et son motif');
    await act(q.getByRole('button', { name: 'Reprendre' }));
    await sleep(1200);
    await tap(track.getByText('Historique de la demande'));
    await sleep(500);
    await reveal(track, 'center');
    await sleep(2600);
    await act(q.getByRole('button', { name: 'Valider' }));
    const recap = m.getByRole('region', { name: 'Votre compte est actif' });
    await recap.waitFor();
    await sleep(400);
    await reveal(recap, 'start');
    await mark('Récapitulatif d’activation', 'Identifiant, accès, prochaines étapes : envoyé au membre, au QG et au chef de mission');
    await sleep(1500);
    await reveal(q.getByRole('heading', { name: /^Boîte de réception/ }), 'start');
    await sleep(3300);
    // F. Prise en main au clavier
    const guide = m.getByRole('region', { name: 'Prise en main' });
    await reveal(guide, 'start');
    await mark('5. Prise en main guidée, au clavier', 'Tab, puis Espace : le focus visible passe à l’étape suivante');
    await m.getByRole('button', { name: 'Télécharger ma carte (SVG)' }).evaluate((el) => el.focus({ preventScroll: true }));
    await sleep(400);
    await p.keyboard.press('Tab');
    await sleep(1800);
    for (let i = 0; i < 3; i++) {
      await p.keyboard.press('Space');
      await sleep(1750);
    }
    out.focusCheck = await m.locator(':focus').evaluate((el) => (el.getAttribute('aria-label') || el.textContent).slice(0, 80) + ' | focus-visible=' + el.matches(':focus-visible')).catch((e) => 'nofocus ' + e);
    out.guideState = await guide.getByRole('progressbar').getAttribute('aria-label').catch(() => '?');
    // G. Fermeture programmée
    const form = m.getByRole('form', { name: 'Départ maîtrisé' });
    await reveal(form, 'start');
    await mark('6. Départ maîtrisé : fermeture programmée (RGPD)', 'Fermeture à J+4 (3 jours minimum), conservation des données au choix : 30 jours ou 1 an');
    await m.getByLabel('Date de fermeture').fill(iso(closing));
    await sleep(700);
    await tap(m.getByLabel('Longue : 1 an'));
    await sleep(2000);
    await tap(m.getByRole('button', { name: 'Programmer la fermeture' }));
    const planned = m.getByRole('region', { name: 'Fermeture programmée' });
    await planned.waitFor();
    await reveal(planned, 'start');
    await sleep(4000);
    // H. Rappel
    await reveal(q.getByRole('heading', { name: 'Horloge de démonstration' }), 'start');
    await mark('7. Horloge de démo « +3 jours » : rappel J-2', 'Le rappel avant fermeture part au membre, au QG et au chef de mission');
    await tap(q.getByRole('button', { name: '+3 jours' }));
    await q.getByText(/Rappel : fermeture de Yanis Benali/).first().waitFor();
    await sleep(2500);
    await reveal(m.getByRole('complementary', { name: 'Notifications' }), 'start');
    await sleep(2500);
    // I. Fermeture
    await mark('8. « +1 jour » : le compte est fermé', `La date de purge des données est affichée : ${longFr(purge)} (conservation 1 an)`);
    await tap(q.getByRole('button', { name: '+1 jour' }));
    const closed = m.getByRole('region', { name: 'Compte fermé' });
    await closed.waitFor();
    await reveal(closed, 'start');
    await sleep(4500);
    // J. Fin
    await mark('Mode fatigue : texte agrandi, cibles de 44 px, animations coupées', 'Statuts lisibles sans la couleur · aria-live · focus géré après chaque action');
    await tap(m.getByRole('button', { name: 'Mode fatigue' }));
    await sleep(3500);
    await mark('Jour 1 → Dernier jour', 'Comptes de test : Camille Durand (admin) · Léa Martin (membre) · sans mot de passe');
    await sleep(4000);
  } catch (e) {
    out.err = String(e).slice(0, 1500);
  } finally {
    stop = true;
    if (loop) await loop.catch(() => {});
    out.duration = ((Date.now() - t0) / 1000).toFixed(1);
    out.frames = frames;
    await ctx.close();
  }
  return out;
}
```
