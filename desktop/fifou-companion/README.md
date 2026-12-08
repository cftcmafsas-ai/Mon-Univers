# Compagnon local FIFOU — socle de détection

Application de bureau multiplateforme préparée avec Tauri 2 et Rust pour macOS et Windows.

## Capacités présentes dans cette première base

- Interroge les volumes que le système identifie comme amovibles, toutes les trois secondes.
- Détecte l'arrivée d'un nouveau volume et affiche une demande de consentement.
- N'ouvre aucun fichier et n'envoie aucune donnée au réseau.
- L'autorisation locale est révocable dans l'état de l'application.
- Le nom, le point de montage, le système de fichiers et la capacité du volume sont affichés pour aider à identifier le disque.

## Ce qui n'est volontairement pas encore activé

- Appairage sécurisé avec Mon Univers et stockage du jeton dans le trousseau système.
- Enregistrement central dans `storage_sync_devices`.
- Calcul des empreintes des fichiers après consentement.
- Envoi des manifestes à `storage-sync-manifest`.
- Notifications natives signées, lancement au démarrage et installateurs macOS/Windows.

Le compagnon n'est donc pas encore un agent de synchronisation opérationnel. La base ne lit pas le contenu du disque et ne prétend pas l'avoir enregistré dans Supabase.

## Construction

Prérequis : Rust stable, les dépendances système Tauri 2 de la plateforme et Node.js uniquement si l'interface web est ensuite étendue.

Depuis ce dossier, utiliser la CLI Tauri 2 pour vérifier les commandes de construction disponibles puis compiler la cible locale. Les artefacts de signature et d'installation seront ajoutés après validation des permissions, de l'appairage et des tests macOS/Windows.

## Sécurité et règles

- Consentement explicite avant tout accès au contenu d'un nouveau volume.
- Aucun mot de passe ni jeton Mon Univers dans l'interface.
- Les futures clés d'appairage devront être à usage unique et les jetons d'appareil conservés dans le trousseau OS.
- Aucun écrasement de fichier ; les conflits seront présentés.
- Les doublons sont d'abord détectés par SHA-256 ; aucune suppression automatique.
- GitHub + Cloudflare uniquement pour les dépôts et services ; aucune dépendance Vercel ou Netlify.
