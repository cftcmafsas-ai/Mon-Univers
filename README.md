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


## Centre d'importation et de synchronisation

La page `importation.html` est reliée au cockpit Mon Univers. Elle permet à l'utilisateur authentifié de déclarer les paramètres non secrets d'un futur stockage SMB et de consulter les équipements et travaux de synchronisation associés.

Le socle Supabase central comprend désormais :

- `storage_sync_devices` : équipements et paramètres de partage SMB (aucun mot de passe n'est enregistré dans cette table).
- `storage_sync_jobs` : suivi des analyses et synchronisations.
- `storage_file_index` : index des fichiers par chemin canonique, application et empreinte SHA-256.
- `storage_file_replicas` : état de vérification des copies cloud et SSD.
- `storage_sync_conflicts` : arbitrage des versions concurrentes et documents potentiellement identiques.

Toutes ces tables ont RLS activé et des politiques d'accès par propriétaire. Le stockage cloud privé reste dans les buckets Mon Nuage et Ma Gestion Web, au sein du projet central Mon Univers.

### Limite matérielle à ce stade

Une page web hébergée ne peut pas ouvrir directement une connexion SMB vers un partage réseau. La déclaration du futur boîtier prépare ses paramètres, mais le test SMB et la synchronisation directe avec le SSD nécessiteront un connecteur local sécurisé, installé sur un ordinateur ou fourni par le boîtier. En attendant le boîtier, l'importation depuis un dossier sélectionné sur le téléphone, la tablette ou l'ordinateur peut déjà transférer les fichiers vers le stockage cloud privé.

Aucune suppression de source ne sera autorisée avant vérification de l'intégrité de la copie cloud et de la copie SSD. Les conflits et versions différentes devront être conservés pour arbitrage.


### Analyse des dossiers depuis un appareil

Le module permet désormais de sélectionner un dossier local depuis un téléphone, une tablette ou un ordinateur. Il conserve les chemins relatifs pour préserver l'arborescence et calcule une empreinte SHA-256 dans le navigateur pour les fichiers jusqu'à 64 Mo. L'inventaire est envoyé à l'Edge Function `storage-sync-manifest`, protégée par JWT et par l'accès propriétaire.

L'analyse compare :
- le même chemin avec la même empreinte : doublon déjà connu ;
- le même contenu sous un autre chemin : doublon potentiel, non réindexé ;
- le même chemin avec un contenu différent : conflit à examiner, sans écrasement ;
- un nouveau chemin et une nouvelle empreinte : nouvelle entrée d'index.

Après comparaison, les fichiers nouveaux sont copiés vers le bucket privé correspondant à l'application (mon-nuage-private ou ma-gestion-web-private). Pour Mon Nuage, les photos, vidéos, fichiers audio, documents et autres éléments sont classés dans leurs catégories dédiées, tout en conservant le chemin relatif du dossier d'origine à l'intérieur de la catégorie. Ma Gestion Web conserve l'arborescence d'origine. Chaque copie est téléchargée à nouveau pour vérification : empreinte SHA-256 pour les fichiers jusqu'à 64 Mo, taille pour les fichiers plus volumineux. Les copies vérifiées sont enregistrées dans storage_file_replicas. Les doublons déjà présents et vérifiés sont ignorés ; les conflits ne sont jamais écrasés automatiquement. Limite actuelle : 200 fichiers par analyse. Les originaux sur l'appareil ne sont jamais déplacés ni supprimés. Le boîtier SMB et la synchronisation SSD ↔ cloud restent à connecter via un agent local sécurisé.


### Suivi de l'inventaire et des conflits

La page `importation.html` affiche désormais les fichiers indexés récemment, leur application de destination, leur chemin d'origine, leur taille et l'état de leur copie cloud vérifiée. La recherche filtre cet inventaire côté navigateur.

Les conflits en attente sont présentés séparément avec le chemin et les empreintes disponibles. L'action « Marquer comme examiné » ferme uniquement le signalement en le passant à `dismissed` ; elle ne supprime, ne déplace, ne renomme et n'écrase aucun fichier. Les décisions qui impliqueraient de remplacer une version ou de conserver deux copies nécessitent encore un véritable flux de résolution et de vérification des octets.

Les historiques affichent le nombre de fichiers analysés, indexés, les doublons, les conflits, les octets transférés et les erreurs éventuelles. Les vues restent limitées aux données du compte connecté par les politiques RLS.


Un contrôle manuel des copies cloud est également disponible depuis cette page : il vérifie la présence de l'objet dans son bucket privé et compare sa taille à celle enregistrée. Il peut marquer une réplique comme vérifiée, obsolète (taille différente) ou en erreur. Ce contrôle ne remplace pas encore une vérification SHA-256 périodique de tous les objets ; il ne modifie et ne supprime jamais les fichiers.


Les fichiers de plus de 6 Mo utilisent désormais le protocole TUS de Supabase Storage avec reprise des transferts interrompus, blocs de 6 Mo et progression visible. Les petits fichiers utilisent l'envoi standard. Aucun mode d'écrasement n'est activé : si un objet existe déjà, il doit être vérifié avant d'être considéré comme une copie valide.


### Versions de sauvegarde immuables

- La table `storage_file_versions` conserve un historique versionné par fichier, avec chemin d’objet séparé, taille, empreinte disponible et date de création.
- La page Importation permet de créer manuellement un point de sauvegarde depuis une copie cloud existante. Chaque version est stockée sous `<utilisateur>/_versions/<fichier>/vN/` avec `upsert: false` : la copie courante n’est ni remplacée ni supprimée. Pour les fichiers jusqu’à 64 Mio, l’empreinte SHA-256 de la copie téléchargée est recalculée et comparée à celle de l’index lorsqu’elle existe.
- Les accès à l’historique sont protégés par RLS et limités au propriétaire authentifié. L’historique propose maintenant « Restaurer comme copie » : la version est téléchargée, sa taille est contrôlée et, jusqu’à 64 Mio, son empreinte SHA-256 est recalculée et comparée. La restauration crée un nouvel objet dans le dossier `restaurations/`, un nouvel élément d’inventaire et une nouvelle réplique cloud ; le fichier courant et l’archive de version restent inchangés. La réplique n’est marquée vérifiée qu’après un contrôle de présence et de taille.
