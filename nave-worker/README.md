# NAVE — Worker Browser Run

Ce dossier contient le Worker dédié au moteur distant de NAVE.

## Architecture
- Cloudflare Worker nommé `nave`.
- Binding Browser Run nommé `BROWSER`.
- Durable Object `BrowserSession` pour isoler la session du navigateur par utilisateur Supabase.
- Authentification via le projet central Supabase de Mon Univers.
- Origines autorisées : Mon Univers, Mon Nuage, Ma Gestion Web, Ma Musique et Espace Créatif.

## Configuration Cloudflare
Dans le projet Worker Cloudflare relié à ce dépôt, ouvrir **Settings > Builds** et définir le **Root directory** sur `nave-worker`. Conserver la commande de déploiement par défaut `npx wrangler deploy`. Le Worker doit être déployé depuis ce dossier, sans modifier la configuration du site Pages Mon Univers.

La configuration ajoute une route limitée à `mon-univers.rodolphetorrestirado.com/nave-api/*` : les autres pages du site ne sont pas concernées. Cette route sert aussi de point d'accès central depuis les quatre applications raccordées.

Le fichier `wrangler.toml` déclare le binding Browser Run et le Durable Object. Aucun jeton Cloudflare n'est nécessaire dans le code : le binding Worker authentifie les appels à Browser Run.

## API
- `GET /health` : état du Worker.
- `GET /api/state` : ouvre ou retrouve la session et retourne une capture d'écran et la liste des onglets.
- `POST /api/navigate` : navigue vers une adresse HTTP(S).
- `POST /api/control` : onglets, précédent/suivant, actualiser, clics, saisie clavier et défilement.
- `DELETE /api/session` : ferme la session de l'utilisateur.

Toutes les routes `/api/*` nécessitent un jeton de session Supabase valide. Les appels provenant d'autres origines sont refusés.

## Limites du premier socle
L'affichage est un flux de captures d'écran pilotées par CDP, pas un iframe. Il s'agit d'une première base fonctionnelle ; il faudra ensuite améliorer la fluidité, la saisie dans les formulaires, la gestion des téléchargements, les autorisations et les protections contre les sites malveillants.
