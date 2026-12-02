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
