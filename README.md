# Mon Univers

> **INFRASTRUCTURE CENTRALE MON UNIVERS — NE PAS MODIFIER NI DUPLIQUER**

Mon Univers est le véritable environnement numérique intelligent qui centralise, organise, protège et gère l'ensemble de l'univers personnel et professionnel. Son cerveau central coordonne les fichiers, appareils, documents, applications et espaces de stockage, reconnaît les données, facilite leur classement et leur recherche, et pilote les sauvegardes, la protection et les automatisations.

## Architecture obligatoire

**Mon Univers est l'unique centre de gestion, de données, de fichiers, de programmes métier, d'authentification, de paramètres et de sauvegarde.** Les quatre applications sont des interfaces/vitrines de consultation et de travail : elles permettent d'utiliser et de modifier les contenus, mais ne doivent pas conserver de stockage, de base de données ou de sauvegarde autonome.

| Application-interface | Domaine | Espace isolé dans Mon Univers |
|---|---|---|
| Mon Nuage | Personnel | `mon-nuage` |
| Ma Gestion Web | Professionnel | `ma-gestion-web` |
| Ma Musique | Musique | `ma-musique` |
| Espace Créatif | Création | `espace-creatif` |

Les quatre espaces sont hébergés dans le même projet central, mais demeurent strictement séparés par `app_slug`, autorisations RLS et buckets privés. Aucun accès transversal n'est permis.

## Infrastructure centrale

- Projet Supabase unique : `lsvfgknxxbhpsgptfxwt` (région Paris, `eu-west-3`).
- `public.managed_apps` et `public.app_access` : applications, comptes et autorisations.
- `public.app_records` : données applicatives structurées, isolées par `app_slug`.
- `public.app_preferences` : paramètres applicatifs centralisés.
- Buckets privés :
  - `mon-nuage-private`
  - `ma-gestion-web-private`
  - `ma-musique-private`
  - `espace-creatif-private`
- `create-app-session` : transfert de session sécurisé depuis Mon Univers vers les quatre interfaces autorisées.
- `storage-sync-manifest` : inventaire de synchronisation accepté pour les quatre espaces applicatifs.

Les quatre buckets sont privés et leurs politiques vérifient l'utilisateur et son droit d'accès à l'application correspondante. Ne jamais rendre ces buckets publics.

## État de raccordement — à ne pas confondre avec la cible

- Mon Nuage : authentification et stockage central utilisés dans les modules principaux ; des préférences d'interface locales subsistent et certains flux doivent encore être audités.
- Ma Gestion Web : connexion centrale et préférences centrales présentes ; le parcours complet des données métier et documents doit encore être vérifié.
- Ma Musique : connexion centrale et migration automatique de l'ancienne bibliothèque locale vers `app_records` et `ma-musique-private` engagées ; vérifier le transfert effectif des bibliothèques et playlists sur un vrai compte avant de supprimer l'ancien projet ou les données historiques.
- Espace Créatif : session centrale et contrôle d'accès ajoutés ; les contenus métier sont encore principalement statiques dans l'interface et leur gestion dynamique centrale reste à construire.

Une bannière d'information a été ajoutée aux pages principales des quatre applications. Les fichiers `ARCHITECTURE-MON-UNIVERS.md` et `AGENTS.md` sont la référence obligatoire avant toute intervention.

## Règles de sécurité et de migration

1. Ne jamais créer un deuxième projet Supabase pour l'une des quatre applications.
2. Ne pas enregistrer de données métier ou de fichiers persistants dans IndexedDB, localStorage ou Cache API.
3. Ne jamais désactiver ou supprimer un ancien projet, bucket ou objet avant inventaire, migration et vérification.
4. Ne jamais annoncer une intégration complète sans tests de connexion, lecture, écriture, upload, téléchargement et isolation des quatre espaces.
5. Les caches temporaires ne sont tolérés que s'ils ne constituent pas une source de vérité et que leur synchronisation centrale est contrôlée.
6. Préserver les données utiles existantes ; les fichiers explicitement identifiés comme tests peuvent être écartés après confirmation de leur caractère temporaire.

## Publication

Sources gérées dans GitHub et publication automatique via Cloudflare Pages/Workers. **Aucun Vercel ni Netlify.**
