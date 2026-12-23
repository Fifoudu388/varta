# Varta — veille aérienne de l'Ukraine en direct

Application web (PWA installable sur iPhone) qui montre en temps réel :

- les **menaces en vol** au-dessus de l'Ukraine (drones, missiles de croisière, balistiques, bombes guidées, MiG-31K, reconnaissance) sur une carte sombre, orientées selon leur cap ;
- les **alertes aériennes actives** par oblast (rouge = missiles / alerte générale, jaune = menace de drones), avec la durée écoulée et les alertes **récemment levées** ;
- un **journal** des apparitions / fins de suivi et des débuts / fins d'alerte.

Interface en français, thème sombre, mobile-first, utilisable aussi sur PC et tablette.

> **Données indicatives.** Les informations viennent de sources publiques (OSINT) et ne sont pas officielles. Elles peuvent être incomplètes ou en retard. Elles ne remplacent pas les sirènes ni les consignes des autorités.

## Sources

| Donnée | Source principale | Secours |
| --- | --- | --- |
| Menaces en vol | Neptun — WebSocket `wss://neptun.in.ua/api/v1/stream` (snapshot / upsert / remove / heartbeat) | Neptun REST `GET /api/v1/threats` toutes les 8 s tant que le WebSocket est coupé (MegaNet `threats.php` n'est pas utilisé pour les menaces) |
| Alertes par oblast | Tryvoha `GET https://tryvoha.online/api/v1/alerts` toutes les 30 s | MegaNet `https://map.megainet.art/api/alerts.php` |
| Fond de carte | Esri « World Dark Gray Base » (sans clé) | OpenStreetMap assombri par CSS si Esri échoue |

Remarques :

- Les fonds CARTO ne sont plus utilisables sans clé API (tuiles « API KEY REQUIRED »), d'où le choix d'Esri.
- Le WebSocket Neptun est ouvert en permanence ; le REST n'est interrogé qu'en secours, jamais plus d'une fois toutes les 8 s (la limite demandée est 5 s).
- Tryvoha est interrogé une fois toutes les 30 s (fenêtre de cache 30–60 s recommandée).
- Les alertes sont agrégées au niveau de l'oblast : rouge si au moins une zone locale est rouge, sinon jaune. Le début d'une alerte est conservé tant que son niveau ne change pas ; les communes/raions en alerte rouge permanente (front) peuvent donc afficher une durée très longue.
- **Mode démo** : bouton « Démo » dans l'en-tête. Aucune requête réseau ; pistes et alertes sont simulées (utile quand une source tombe ou pour tester le son et la vibration).
- **Son / vibration** : un carillon discret et une vibration se déclenchent à l'apparition d'une nouvelle alerte rouge pendant que l'application est ouverte (bouton haut-parleur pour couper). Sur iPhone, le son nécessite un premier geste sur la page ; la vibration n'est pas prise en charge par Safari iOS.
- **Journal** : conservé en mémoire (80 entrées max) ; les alertes récemment levées sont gardées 45 min dans le stockage local.

## Lancer en local

```bash
npm install
npm run dev       # http://localhost:3000
npm run build     # build de production dans dist/ (icônes + typecheck + bundle)
npm run preview   # sert dist/ sur http://localhost:3000
npm run icons     # régénère les icônes PWA (public/icons, aussi fait par le build)
npm run shapes    # ré-encode les contours des oblasts (src/data/oblasts-shapes.ts)
```

## Déployer gratuitement, sans carte bancaire

Le build est statique et utilise des chemins relatifs : il fonctionne à la racine d'un domaine comme dans un sous-dossier (par exemple `https://<compte>.github.io/varta/`). Le manifeste, le service worker et leur portée (`scope`) sont eux aussi relatifs au sous-dossier.

### Option A — GitHub Pages (dépôt public, via GitHub Actions)

Le dépôt est prêt : <https://github.com/Fifoudu388/varta> (branche `main`).

1. Dans le dépôt : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
2. À chaque `git push` sur `main` (ou via **Actions → Déployer Varta sur GitHub Pages → Run workflow**), le workflow `.github/workflows/deploy.yml` installe les dépendances, construit le site et le publie à <https://fifoudu388.github.io/varta/>.
3. Le dossier `dist/` et les icônes ne sont pas versionnés : ils sont générés par le workflow (`npm install`, puis `npm run build`).

Pour un autre compte, il suffit de dupliquer ce dépôt (le workflow s'adapte tout seul au nom du dépôt et au sous-dossier).

### Option B — Cloudflare Pages, en glisser-déposer (aucun dépôt nécessaire)

1. Récupérer le dossier `dist/` (ou l'archive `varta-dist.zip`, qui contient le contenu de `dist/` à la racine).
2. Aller sur <https://dash.cloudflare.com/> → créer un compte gratuit (aucune carte demandée).
3. Menu **Workers & Pages** → **Create** → onglet **Pages** → **Upload assets** (glisser-déposer).
4. Nom du projet : `varta` → **Create project**.
5. Déposer le dossier `dist` (ou le fichier `varta-dist.zip`) → **Deploy site**.
6. Le site est en ligne à `https://varta.pages.dev` (ou `https://<nom>.pages.dev`). Pour mettre à jour : même écran → **Create new deployment** → redéposer un nouveau build.

## Installer sur iPhone

1. Ouvrir l'adresse du site dans **Safari**.
2. Bouton **Partager** → **Sur l'écran d'accueil** → **Ajouter**.
3. Varta s'ouvre alors en plein écran, avec son icône, comme une application (manifest + service worker pour la coque hors-ligne).

## Structure

```
.github/workflows/deploy.yml  build + publication GitHub Pages
index.html                  page hôte (manifest, icônes, thème)
public/manifest.webmanifest PWA (start_url et scope relatifs : compatibles sous-dossier)
public/sw.js                service worker (coque applicative hors-ligne)
public/icons/               icônes 192/512/maskable/apple-touch (générées par npm run icons / build)
scripts/gen-icons.mjs       génère les icônes (sharp)
scripts/encode-oblasts.mjs  encode les contours en polylignes compactes
src/App.tsx                 mise en page, onglets, toast, titre d'onglet
src/components/MapView.tsx  carte Leaflet (fonds, oblasts en alerte, pistes orientées, traces)
src/components/*Panel.tsx   menaces, alertes, journal, résumé, en-tête
src/hooks/useVarta.ts       orchestration : flux, alertes, journal, son, états de source
src/services/neptun.ts      WebSocket Neptun + repli REST
src/services/alerts-sources.ts  Tryvoha + secours MegaNet
src/services/demo.ts        simulateur (mode démo)
src/lib/alerts.ts           agrégation par oblast, alertes récemment levées
src/lib/polyline.ts         décodage des contours compacts → GeoJSON
src/data/oblasts.ts         les 27 unités (noms français, slugs, noms ukrainiens, ISO)
src/data/oblasts-shapes.ts  contours des oblasts (geoBoundaries simplifiés, encodés)
```

## Limites connues

- Les données sont fournies « telles quelles » par des projets tiers gratuits : si Neptun, Tryvoha et MegaNet tombent en même temps, l'application l'indique et propose le mode démo.
- Les localités sont translittérées automatiquement de l'ukrainien (translittération officielle simplifiée) ; quelques noms peuvent différer des usages français.
- Le fond Esri et les données ne sont pas mis en cache hors-ligne : seul le code de l'application l'est.
