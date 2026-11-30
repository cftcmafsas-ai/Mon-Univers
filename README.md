# Mon Univers

Mon Univers est le cœur central de l'écosystème : identité, authentification, autorisations, données applicatives et stockage privé.

## Architecture cible

- **Mon Univers** : projet Supabase central pour les comptes, les sessions, les droits, les données et le stockage.
- **Mon Nuage** : interface et modules personnels. Ses données restent isolées dans l'espace applicatif `mon-nuage`.
- **Ma Gestion Web** : interface et modules professionnels. Ses données restent isolées dans l'espace applicatif `ma-gestion-web`.
- Les deux applications utilisent l'identité et les autorisations centrales ; elles ne doivent pas créer de comptes locaux indépendants.
- Les préférences propres à chaque application restent identifiées par leur `app_slug`.

## Socle central livré

Migration `supabase/migrations/20261130111100_central_app_data_foundation.sql` :

- `public.app_records` : stockage structuré JSON par propriétaire, application et module.
- `public.app_preferences` : préférences par propriétaire et application.
- RLS : accès limité à l'utilisateur authentifié et à ses autorisations `app_access`.
- Buckets privés `mon-nuage-private` et `ma-gestion-web-private`, avec chemins de fichiers commençant par l'UUID du propriétaire.

Cette migration est additive. Elle ne déplace ni ne supprime les anciennes données et ne désactive aucun ancien projet.

## Étapes restant à réaliser

1. Sauvegarder/exporter les bases et fichiers historiques.
2. Relier et vérifier les comptes existants avant toute fusion.
3. Migrer les données métier de Ma Gestion Web depuis les stockages locaux des appareils et les fichiers associés.
4. Réactiver Mon Nuage au moment planifié pour exporter ses tables et ses objets Storage.
5. Mettre en place et tester le SSO inter-domaines sécurisé.
6. Basculer chaque frontend vers le projet central, tester les droits et la récupération des données, puis seulement retirer les dépendances historiques.

## Publication

Le dépôt est destiné à une publication automatique via Cloudflare Pages. Le propriétaire gère la configuration Cloudflare.
