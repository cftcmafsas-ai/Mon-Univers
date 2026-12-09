# Instructions obligatoires — dépôt Mon Univers

Avant toute intervention, lire intégralement `ARCHITECTURE-MON-UNIVERS.md`.

Cette charte est la référence fonctionnelle et technique prioritaire. Ne jamais la remplacer par une interprétation simplifiée.

- Mon Univers est le cerveau et l'infrastructure uniques.
- Mon Nuage, Ma Gestion Web, Ma Musique, Espace Créatif, NAVE Navigateur et NAVE Messagerie sont des interfaces connectées, sans stockage ni gestion métier autonomes. L’Agenda reste un module interne de Mon Univers.
- Toutes les données, tous les fichiers, programmes, comptes, sauvegardes et paramètres sont gérés dans Mon Univers.
- Maintenir un cloisonnement strict par `app_slug`, bucket privé et politiques RLS. Le registre `managed_apps`/`app_access` est extensible ; toute nouvelle application fonctionnelle doit passer par `register-managed-app`. GoPro et Guérisseur de l’Âme restent des sites de présentation, hors registre.
- Ne pas dupliquer Supabase et ne pas introduire de stockage persistant local dans les applications.
- Ne pas désactiver une source existante avant migration et vérification.
- Tester les flux d'authentification, de lecture, d'écriture, de fichiers et de permissions avant d'annoncer une intégration terminée.
- GitHub + Cloudflare uniquement ; aucun déploiement Vercel/Netlify.

## Référence obligatoire — mosaïques de dossiers
Avant toute modification des mosaïques de dossiers de Mon Univers ou FIFOU, lire intégralement `docs/architecture/BASE-DE-REFERENCE-MOSAIQUES-DOSSIERS.md`. Cette fiche est la base commune validée ; ses angles, sa profondeur 3D et ses espacements sont à préserver hors demande explicite.


## RÈGLE OBLIGATOIRE AVANT TOUTE INTERVENTION

Avant toute lecture technique approfondie, modification, correction, ajout ou déploiement, lire intégralement `REGLE-GENERALE-MON-UNIVERS.md`. Cette charte est prioritaire et s'applique à toutes les applications et à tous les services externes présents ou futurs.

Mon Univers est le centre unique de connexion, d'autorisations, d'intégrations, de données, de fichiers, de paramètres et de gestion. Toute nouvelle application ou intégration (Facebook, WhatsApp, Drive, YouTube, messageries et autres) doit réutiliser les services centraux Mon Univers et les API/OAuth officiels des fournisseurs. Ne jamais créer de système de connexion, stockage, projet Supabase ou bucket autonome. Chaque application conserve sa propre interface et son espace logique cloisonné, mais travaille sur les données centrales autorisées.

Vérifier l'état réel des intégrations avant de les annoncer comme opérationnelles. Ne pas simuler les capacités d'un fournisseur. Secrets et jetons côté serveur. Préserver les données ; aucune suppression ou migration sans autorisation explicite. GitHub + Cloudflare uniquement ; aucun Vercel ni Netlify.
