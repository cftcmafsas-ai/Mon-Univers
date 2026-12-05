# Règle générale obligatoire — écosystème universel Mon Univers

> **RÈGLE PRIORITAIRE POUR TOUTE INTERVENTION, APPLICATION, SERVICE, DONNÉE OU NOUVELLE FONCTIONNALITÉ. À LIRE AVANT DE COMMENCER.**

## Principe non négociable

**Mon Univers est le centre unique de l'écosystème numérique.** Il centralise l'identité, les connexions, les autorisations, les intégrations, les données, les fichiers, les paramètres, la gestion et les sauvegardes. Aucune application ne doit devenir un système parallèle ou créer son propre silo technique.

Cette règle s'applique à toutes les applications existantes et futures, à tous les services externes et à toutes les nouvelles entrées, sans exception de principe : Facebook, WhatsApp, Instagram, Google Drive, YouTube, messageries, outils professionnels et tout autre service ajouté ultérieurement.

## Fonctionnement attendu

1. **Point d'entrée central :** rechercher, ajouter, connecter, autoriser, gérer et déconnecter les services depuis Mon Univers au moyen d'un mécanisme commun.
2. **Connecteurs réutilisables :** chaque fournisseur est raccordé au système central de connecteurs de Mon Univers. Une nouvelle intégration réutilise ce mécanisme au lieu de créer une connexion isolée dans une application.
3. **Authentification sûre :** utiliser les mécanismes officiels du fournisseur (OAuth/API, autorisations et scopes). Les secrets et jetons sont conservés côté serveur dans un stockage sécurisé. Ne jamais demander ni enregistrer les mots de passe externes en clair.
4. **Capacités réelles :** afficher et exécuter uniquement les actions réellement permises par l'API et les autorisations du fournisseur. Si un service ne propose qu'un accès partiel ou une ouverture de site, le dire clairement ; ne jamais simuler une intégration complète.
5. **Stockage central unique :** les données et fichiers que l'utilisateur choisit de conserver sont gérés par Mon Univers dans l'infrastructure centrale, avec séparation stricte par utilisateur, application et service. Utiliser le bucket privé central `mon-univers`; ne pas créer un bucket par application ou par fournisseur.
6. **Espaces applicatifs cloisonnés :** chaque application conserve son nom, son interface, son rôle et son espace logique. Elle lit et modifie les mêmes données centrales autorisées que Mon Univers, sans créer une copie indépendante. Les modifications autorisées doivent être visibles depuis les deux interfaces.
7. **Applications nouvelles :** toute nouvelle application est enregistrée et autorisée par le registre et les contrôles d'accès centraux de Mon Univers, puis utilise les mêmes services partagés. Aucun nouveau projet Supabase, stockage ou système de connexion parallèle.
8. **Traçabilité et contrôle :** vérifier l'identité, les droits, le périmètre des données, les erreurs, les renouvellements de jetons et les révocations. Ne jamais élargir les permissions par défaut.

## Règles d'implémentation

- Avant chaque intervention, lire cette charte ainsi que les documents d'architecture du dépôt et inspecter les services centraux existants avant d'ajouter quoi que ce soit.
- Ne pas confondre centralisation du stockage et intégration d'un fournisseur : chaque fournisseur nécessite ses API, son OAuth, ses scopes, ses limites et ses tests.
- Ne pas modifier une interface, supprimer des données, migrer ou désactiver un ancien service sans l'autorisation explicite requise.
- Ne jamais déclarer une connexion, synchronisation ou migration terminée sans test réel concluant.
- GitHub et Cloudflare uniquement pour les dépôts et déploiements. **Pas de Vercel ni Netlify.**
- Cette charte prévaut sur toute ancienne note contradictoire. Si un document technique plus ancien dit autre chose, le signaler et le corriger avant de poursuivre le développement concerné.

## Référence centrale

Le dépôt **Mon-Univers** et le projet Supabase central `lsvfgknxxbhpsgptfxwt` sont la référence d'architecture. Cette copie est présente dans chaque dépôt pour que la règle soit visible dès son ouverture.
