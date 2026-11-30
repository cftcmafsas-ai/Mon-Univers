# Mon Univers

Mon Univers est le cœur central de l'écosystème : identité, authentification, autorisations, données applicatives et stockage privé.

## Architecture cible

- **Mon Univers** : projet Supabase central pour les comptes, les sessions, les droits, les données et le stockage.
- **Mon Nuage** : interface et modules personnels. Ses données restent isolées dans l'espace applicatif `mon-nuage`.
- **Ma Gestion Web** : interface et modules professionnels. Ses données restent isolées dans l'espace applicatif `ma-gestion-web`.
- Les deux applications utilisent l'identité et les autorisations centrales ; elles ne doivent pas créer de comptes locaux indépendants.
- Les préférences propres à chaque application restent identifiées par leur `app_slug`.

## Socle central livré

Migration `supabase/migrations/20261130101444_central_app_data_foundation.sql` :

- `public.app_records` : stockage structuré JSON par propriétaire, application et module.
- `public.app_preferences` : préférences par propriétaire et application.
- RLS : accès limité à l'utilisateur authentifié et à ses autorisations `app_access`.
- Buckets privés `mon-nuage-private` et `ma-gestion-web-private`, avec chemins de fichiers commençant par l'UUID du propriétaire.

Les migrations `20261130103301_ma_gestion_web_central_access_admin.sql` et `20261130103332_ma_gestion_web_current_user_access.sql` ajoutent les RPC sécurisées de contrôle des accès à Ma Gestion Web : vérification du niveau courant, liste des comptes autorisés et attribution/retrait des droits par l'administrateur.

La migration `20261130103946_allow_ma_gestion_web_users_to_delete_owned_data.sql` permet aux utilisateurs disposant d'un accès complet de supprimer leurs propres données et fichiers, sans pouvoir accéder à ceux des autres comptes.

La première bascule de Ma Gestion Web est engagée : la connexion, la vérification des droits, les modules métier, les préférences et les fichiers nouveaux utilisent désormais le projet central Mon Univers. Les anciennes données locales peuvent être importées depuis le navigateur où elles se trouvent, après confirmation à la première connexion. Les fichiers locaux IndexedDB sont envoyés vers le bucket privé lors de leur synchronisation.

Cette migration est additive. Elle ne déplace ni ne supprime les anciennes données et ne désactive aucun ancien projet. L'import des données locales dépend encore de l'ouverture de l'application sur chaque appareil concerné et de la confirmation de l'utilisateur.

## Étapes restant à réaliser

1. Sauvegarder/exporter les bases et fichiers historiques.
2. Relier et vérifier les comptes existants avant toute fusion.
3. Terminer et vérifier l’import des données métier locales de Ma Gestion Web sur chaque appareil concerné, y compris les pièces jointes historiques.
4. Réactiver Mon Nuage au moment planifié pour exporter ses tables et ses objets Storage.
5. Mettre en place et tester le SSO inter-domaines sécurisé.
6. Tester la synchronisation multi-appareils, les pièces jointes, les comptes secondaires et les droits avant de retirer l’ancien projet Supabase de Ma Gestion Web.

## Publication

Le dépôt est destiné à une publication automatique via Cloudflare Pages. Le propriétaire gère la configuration Cloudflare.
