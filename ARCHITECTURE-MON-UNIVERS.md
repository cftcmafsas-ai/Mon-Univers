# Charte fondamentale — Mon Univers

> **INFRASTRUCTURE CENTRALE MON UNIVERS — NE PAS MODIFIER NI DUPLIQUER**

## Mission

Mon Univers est un véritable environnement numérique intelligent conçu pour centraliser, organiser, protéger et gérer l'ensemble de l'univers personnel et professionnel.

Bien plus qu'un simple espace de gestion, Mon Univers dispose d'un cerveau central intelligent capable de comprendre la démarche de l'utilisateur, de reconnaître ses données, d'anticiper ses besoins et d'automatiser ses opérations.

Grâce à son intelligence centrale, il coordonne les fichiers, les appareils, les documents, les applications et les espaces de stockage de tous les espaces fonctionnels.

Ses fonctions comprennent notamment :
- importation intelligente et classement automatique ;
- recherche universelle ;
- mémoire visuelle et auditive ;
- assistance vocale ;
- sauvegarde synchronisée, automatique et personnalisée ;
- protection des données ;
- coordination des applications et des appareils ;
- organisation et automatisation évolutives.

**Un seul univers, une seule intelligence centrale, tous les outils réunis.**

Mon Univers est l'environnement numérique personnel et professionnel qui évolue avec l'utilisateur et travaille intelligemment à ses côtés.

## Architecture obligatoire

Mon Univers est l'unique infrastructure centrale de données et de fonctionnement. Les applications fonctionnelles sont des interfaces connectées à cette infrastructure ; les sites de présentation restent hors du registre applicatif. Elles permettent de consulter, saisir, modifier et utiliser les contenus, mais ne possèdent aucun stockage, aucune base de données, aucun programme métier ni aucun système de sauvegarde indépendant.

| Interface | Domaine fonctionnel | Espace central exclusif |
|---|---|---|
| Mon Nuage | Vie personnelle et documents personnels | Mon Univers — espace `mon-nuage` |
| Ma Gestion Web | Travail et activité professionnelle | Mon Univers — espace `ma-gestion-web` |
| Ma Musique | Bibliothèque, titres, playlists et musique | Mon Univers — espace `ma-musique` |
| Espace Créatif | Contenus et activités de l'espace créatif | Mon Univers — espace `espace-creatif` |\n| NAVE Navigateur | Navigation, favoris, historique et préférences | Mon Univers — espace `nave-navigateur` et `preferences.nave` |\n| NAVE Messagerie | Comptes, messages, dossiers et pièces jointes | Mon Univers — espace `nave-messagerie` et service `mail-hub` |\n| Agenda | Rendez-vous, tâches, notes et rappels | Module Mon Univers — `preferences.agenda.events` |

Les espaces restent séparés logiquement et par autorisations : une application ne doit jamais accéder aux données d'une autre. Cette séparation logique ne crée pas quatre infrastructures autonomes : tout réside dans le projet central Mon Univers.


## Paramètres centraux Mon Univers

Les préférences générales de Mon Univers sont conservées dans `public.mon_univers_settings`, séparément des espaces applicatifs. Une ligne par utilisateur contient un objet JSON `preferences` et un horodatage `updated_at`. La table est protégée par RLS : chaque utilisateur authentifié ne peut lire, créer, modifier ou supprimer que sa propre ligne. Le thème du centre de contrôle est le premier réglage raccordé à ce stockage ; les réglages détaillés du NAS, de NAVE et des applications restent à raccorder et ne doivent pas être présentés comme opérationnels avant leurs tests.

Le transfert de session entre Mon Univers et les applications utilise un lien temporaire Supabase de type `magiclink`. La fonction `create-app-session` contrôle le jeton de l’utilisateur et son droit d’accès, puis génère le jeton temporaire ; chaque application le valide avec `verifyOtp` de type `magiclink`. Les interfaces utilisent `sessionStorage` afin que la session de l’application ne soit pas conservée comme une connexion persistante dans le stockage local du navigateur. Les ouvertures doivent être testées dans un navigateur réel après chaque évolution du flux.

Les sources des fonctions Edge déployées doivent être versionnées dans `supabase/functions/` et rester synchronisées avec les versions actives du projet central :
- `create-app-session` : ouverture de session inter-applications, vérification de l'utilisateur et de son droit d'accès ;
- `storage-sync-manifest` : inventaire central des fichiers, détection des doublons et conflits avant transfert.

## Règles non négociables

1. Un seul projet Supabase central : `lsvfgknxxbhpsgptfxwt`.
2. Tous les enregistrements, fichiers, programmes de gestion, paramètres, sauvegardes et autorisations sont centralisés dans Mon Univers.
3. Aucune application fonctionnelle ne doit créer ni conserver de base de données, de stockage cloud, de sauvegarde, de compte ou de programme métier autonome.
4. Toute lecture ou modification depuis une application passe par les services centraux Mon Univers et respecte son identifiant d'espace (`app_slug`).
5. Les fichiers sont stockés dans les espaces privés centraux dédiés à chaque application. Aucun partage implicite entre espaces n'est permis.
6. Le stockage navigateur (IndexedDB, Cache API, localStorage) ne doit jamais devenir une source persistante de fichiers, de données métier ou de sauvegardes. Un cache temporaire non autoritaire peut être utilisé uniquement si sa synchronisation centrale est garantie et documentée.
7. L'authentification, les sessions, les permissions, les sauvegardes, l'indexation, la recherche universelle et les automatisations sont pilotés par Mon Univers.
8. Ne jamais couper un ancien stockage ou une fonction locale avant d'avoir vérifié la migration, l'intégrité et l'accès aux données utiles.
9. Ne jamais supprimer un projet, une table, un bucket ou un objet historique sans inventaire, vérification des dépendances et validation explicite.
10. Toute évolution doit préserver le cloisonnement de chaque espace et la capacité de consulter/travailler depuis Mon Univers comme depuis l'interface correspondante.

## Contrôle avant toute modification

Avant de modifier un dépôt :
- lire cette charte et le fichier `AGENTS.md` ;
- identifier où les données et fichiers sont actuellement lus et écrits ;
- vérifier les appels Supabase, IndexedDB, localStorage, Cache API, API externes et éventuels anciens projets ;
- vérifier les politiques RLS et Storage du projet central ;
- ne jamais annoncer une connexion ou une sauvegarde centralisée sans test réel ;
- documenter les fonctions non encore raccordées et les risques de migration.

## Publication

Les sources sont gérées dans GitHub. La publication se fait par le déploiement automatique Cloudflare Pages/Workers configuré pour le dépôt. Ne pas utiliser Vercel ni Netlify.


## Directive opérationnelle — centralisation prioritaire et remise à zéro

Cette directive prévaut sur toute ancienne consigne ambiguë.

- Mon Univers est le seul système autorisé à conserver durablement les fichiers, données, programmes métier, paramètres, comptes et sauvegardes des applications fonctionnelles.
- Les quatre sites ne sont que des vitrines/interfaces : ils transmettent les lectures et écritures aux services centraux de Mon Univers. Ils ne créent aucun stockage autonome, aucune base séparée et aucune sauvegarde locale persistante.
- Tout nouvel ajout ou toute modification doit être enregistré immédiatement dans l'espace central correspondant (mon-nuage, ma-gestion-web, ma-musique ou espace-creatif). L'interface ne doit annoncer un enregistrement réussi qu'après confirmation du service central.
- Les données d'essai de l'ancien stockage Mon Nuage, dont les 68 objets physiques, sont à abandonner et supprimer via l'API Storage officielle. Elles ne doivent pas être réimportées ni conservées comme données de référence.
- Avant de verrouiller les écritures indépendantes, inventorier et transférer les seules données utiles des quatre applications. Une fois la centralisation opérationnelle et les écritures centrales raccordées, désactiver les écritures autonomes sur chaque vitrine et afficher explicitement : « Stockage centralisé dans Mon Univers — aucun enregistrement indépendant sur ce site. »
- Ne jamais supprimer des objets Storage par SQL direct : utiliser exclusivement l'API Storage.
- GitHub + Cloudflare uniquement. Aucun déploiement Vercel ou Netlify.

**État de préparation :** le projet Supabase central est actif et les quatre espaces privés sont créés. Leur inventaire récent indiquait zéro objet dans ces quatre buckets et zéro ligne dans app_records ; la centralisation complète des données et des envois n'est donc pas encore validée. Les vérifications matérielles attendront les disques et le boîtier.


## Préférences centralisées complémentaires

Le navigateur NAVE utilise la session Mon Univers. Le thème général, la disposition des widgets et les bulles de raccourcis du tableau de bord sont enregistrés dans `mon_univers_settings.preferences`. Son thème, ses favoris et son historique sont enregistrés dans `mon_univers_settings.preferences.nave` ; les anciennes valeurs locales sont importées vers ce stockage central avant suppression des copies locales lisibles. Les préférences de Ma Gestion Web (`mg-pastel-theme-v1`) et de Ma Musique (langue, apparence, ambiance céleste) utilisent `app_preferences` avec les droits de l’application correspondante. Les clés d’API de services externes ne doivent pas être enregistrées dans `app_preferences` : elles doivent être conservées côté serveur.


## Messagerie centralisée et partage entre applications

La messagerie est un service central de Mon Univers. Les interfaces Mon Univers, Ma Gestion Web et Mon Nuage ne créent pas de comptes de messagerie locaux : elles consultent le même registre central par le service Edge Function authentifié `mail-hub`.

- `public.mail_connections` conserve les métadonnées des boîtes et les jetons chiffrés côté serveur.
- `public.mail_messages`, `public.mail_folders`, `public.mail_attachments` et `public.mail_sync_runs` conservent les éléments synchronisés.
- `public.mail_oauth_states` conserve les états OAuth à usage unique et à durée limitée.
- Les tables sont protégées par RLS ; les rôles `anon` et `authenticated` n'ont aucun droit SQL direct. Seul le service `service_role` utilisé côté serveur y accède.
- La fonction `mail-hub` exige une session Mon Univers valide, vérifie le propriétaire de chaque boîte et chiffre les jetons avec AES-GCM avant leur stockage.
- Gmail et Microsoft 365 disposent du flux OAuth2/PKCE, de la synchronisation initiale et de l'envoi par leurs API officielles. La détection des domaines personnalisés utilise les enregistrements MX DNS pour reconnaître Google Workspace et Microsoft 365.
- Les paramètres IMAP/SMTP des autres fournisseurs sont reconnus lorsqu'ils figurent dans le catalogue. Leur transport IMAP/SMTP distant n'est pas encore opérationnel dans le service : il nécessite une passerelle réseau sécurisée dédiée. Proton Mail nécessite son Bridge.
- Les identifiants OAuth des applications et la clé de chiffrement doivent être configurés comme secrets Edge Function (`MAIL_GOOGLE_CLIENT_ID`, `MAIL_GOOGLE_CLIENT_SECRET`, `MAIL_MICROSOFT_CLIENT_ID`, `MAIL_MICROSOFT_CLIENT_SECRET`, `MAIL_ENCRYPTION_KEY`). Ils ne doivent jamais être placés dans GitHub, dans les pages HTML ou dans `app_preferences`.
- Les URI de retour OAuth doivent être enregistrées exactement : `https://mon-univers.rodolphetorrestirado.com/messagerie.html`.

La synchronisation inter-applications repose sur le registre central : les interfaces Ma Gestion Web et Mon Nuage affichent le nombre et l'état des comptes reliés au même utilisateur. L'authentification initiale auprès du fournisseur reste obligatoire : une adresse e-mail seule ne prouve pas la propriété de la boîte et ne peut pas autoriser l'accès.


## NAVE, Agenda et registre extensible

NAVE Navigateur et NAVE Messagerie sont des applications fonctionnelles intégrées à Mon Univers. Elles utilisent la session centrale et les services centraux ; elles ne créent pas de compte Supabase autonome. Le navigateur conserve ses favoris, son historique et ses préférences dans `mon_univers_settings.preferences.nave`. La messagerie utilise exclusivement `mail-hub` et les tables centrales `mail_*`.

L'Agenda reste un module intégré directement à Mon Univers, sans domaine indépendant. Ses éléments sont conservés dans `mon_univers_settings.preferences.agenda.events`.

Le registre `managed_apps` et les autorisations `app_access` sont la source de vérité pour toutes les applications fonctionnelles. Les services `app-records`, `app-preferences`, `app-storage` et `create-app-session` doivent se baser sur ce registre, jamais sur une liste figée des applications. La fonction `register-managed-app` prépare automatiquement l'entrée du registre, le droit administrateur du créateur et le bucket privé `<slug>-private`. Elle limite les destinations aux sous-domaines HTTPS officiels.

GoPro et Guérisseur de l'Âme sont des sites de présentation et d'information : ils ne doivent pas être inscrits dans `managed_apps`, ne reçoivent pas de bucket privé central et ne sont pas traités comme des applications fonctionnelles.


## Coffre-fort des comptes — retiré

Le coffre-fort fonctionnel des comptes externes a été supprimé à la demande du propriétaire et ne doit pas être recréé. Les anciennes tables `account_vault_items` et `account_vault_config`, ainsi que la capacité `list_saved_accounts`, ont été retirées. Les identifiants et mots de passe externes ne doivent pas être collectés dans Mon Univers ni transmis à FIFOU.

Les connexions aux fournisseurs passent exclusivement par les flux officiels OAuth/API du service central `service-connections`. Les jetons nécessaires sont chiffrés et conservés côté serveur dans `service_connections`. Les secrets techniques de Supabase, GitHub, Cloudflare et FIFOU restent des secrets serveur distincts ; leur conservation est indispensable au fonctionnement et ne constitue pas un coffre-fort utilisateur.


## Assistant central et interaction vocale

L'assistant de Mon Univers est le point d'entrée conversationnel principal. Il s'ouvre automatiquement après authentification sur le tableau de bord, utilise le contexte général `mon-univers` par défaut, et peut ensuite basculer explicitement vers un espace autorisé. L'historique des conversations reste dans les tables centrales `ai_conversations` et `ai_messages`, sans copie persistante dans le stockage local du navigateur. La dictée et la lecture vocale utilisent les capacités vocales du navigateur en français (`fr-FR`) ; elles ne transmettent pas les mots de passe au modèle.

Le service `ai-chat` utilise le modèle Gemini Flash actuellement maintenu. La validation JWT automatique au niveau de la passerelle est désactivée pour permettre les requêtes OPTIONS CORS ; la fonction vérifie elle-même le jeton Bearer Supabase et les autorisations avant toute lecture ou action. Toute modification ou suppression continue d'exiger une confirmation explicite.


---

## RÈGLE GÉNÉRALE UNIVERSELLE — PRIORITÉ ABSOLUE

Cette section complète et **remplace toute formulation antérieure incompatible** dans ce document, les anciens fichiers d'architecture et les consignes des applications.

**Mon Univers est le centre unique de tout l'écosystème numérique**, pas uniquement des quatre applications historiques listées plus haut. Toute application existante ou future et tout service externe (Facebook, WhatsApp, Instagram, Google Drive, YouTube, messageries, services professionnels et autres) doivent être ajoutés, connectés, autorisés et gérés par le même système central Mon Univers.

- Toutes les connexions et intégrations réutilisent le registre et les services centraux de Mon Univers. Utiliser les API/OAuth officiels, les scopes réellement accordés et les limites du fournisseur. Ne jamais simuler une connexion ou annoncer une capacité non disponible.
- Les mots de passe externes ne sont jamais collectés ni stockés en clair. Les jetons et secrets restent côté serveur, chiffrés et soumis au moindre privilège.
- **Stockage de fichiers unique :** le bucket privé central `mon-univers`. Ne pas créer de bucket séparé par application ou par fournisseur. Les chemins et données restent cloisonnés par utilisateur, application et service via les contrôles d'accès.
- Les applications conservent leur identité, leur interface et leur domaine fonctionnel. Mon Univers et l'application concernée consultent et modifient les mêmes données centrales autorisées ; les modifications doivent être reflétées dans les deux interfaces, sans copie métier autonome.
- Toute nouvelle application est inscrite dans le registre central et passe par les autorisations centrales avant utilisation.
- Toute mention plus ancienne de buckets privés distincts par application, de projets Supabase autonomes ou de stockage parallèle est **obsolète et ne doit pas guider une nouvelle implémentation**. Les ressources existantes ne sont pas supprimées automatiquement : leur inventaire, migration, test et suppression éventuelle nécessitent validation explicite.
- Avant chaque intervention, lire `REGLE-GENERALE-MON-UNIVERS.md`, `AGENTS.md` et les documents de l'application. Inspecter les services existants avant de créer quoi que ce soit.
- Ne jamais déclarer une intégration ou une synchronisation terminée sans test réel concluant.
- GitHub + Cloudflare uniquement ; aucun Vercel ni Netlify.

La centralisation du stockage ne signifie pas que chaque service externe est déjà connecté. Chaque fournisseur doit être intégré et testé séparément selon ses API et autorisations réelles.


## Moteur universel de détection des doublons — FIFOU

Le moteur central `duplicate-engine` est une Edge Function de Mon Univers. Elle est réservée à l'administrateur central authentifié et interroge uniquement les lignes de `storage_file_index` appartenant à cet utilisateur.

- Les fichiers identiques sont regroupés par empreinte SHA-256 exacte et taille identique, quel que soit leur `app_slug`.
- Les dossiers non vides sont comparés par manifeste récursif : chemins relatifs triés, empreintes SHA-256 et tailles. Le nom du dossier n'est pas utilisé comme preuve d'identité.
- Les fichiers sans empreinte valide sont comptabilisés mais exclus des conclusions exactes. Les groupes d'empreintes présentant des tailles différentes sont signalés comme anomalies, pas comme doublons.
- Le scan est paginé et plafonné à 20 000 entrées par exécution ; le rapport indique explicitement s'il est tronqué.
- Le rapport est enregistré dans `app_records`, `app_slug='mon-univers'`, `module_key='duplicate_analysis'`. Les résultats restent cloisonnés par propriétaire.
- Cette première version est strictement en lecture seule sur les fichiers : elle ne déplace, ne renomme et ne supprime aucun objet Storage. La mise en quarantaine/restauration est une étape distincte qui devra conserver le chemin d'origine et exiger un accord explicite avant tout déplacement.

La fonction est versionnée dans `main`, déclarée dans `supabase/config.toml`, incluse dans le workflow de déploiement Supabase et déployée dans le projet central Supabase (fonction active, version 1 vérifiée le 8 décembre 2026). La validation Deno du code et les contrôles du workflow doivent rester obligatoires à chaque évolution.

## Détection des disques et compagnon local

Un navigateur web ne peut pas surveiller de façon fiable les branchements USB ou les volumes du système d'exploitation en arrière-plan. Le registre central `storage_sync_devices` et le protocole `https_agent` existent déjà ; `storage-sync-manifest` accepte les inventaires de fichiers avec SHA-256 après enregistrement et autorisation d'un appareil.

La suite nécessite un compagnon natif signé pour macOS et Windows. Il devra :
- détecter les nouveaux volumes sans lire leur contenu avant accord ;
- présenter une demande d'enregistrement explicite ;
- après accord, enregistrer l'appareil dans Mon Univers, parcourir les fichiers sans suivre les liens symboliques, calculer les empreintes et envoyer les manifestes par lots ;
- utiliser la session centrale avec un appairage local sécurisé et conserver les jetons uniquement dans le trousseau système ;
- synchroniser sans écraser un objet existant et utiliser le moteur universel de doublons avant toute proposition de résolution.

Aucun agent natif n'est encore installé ou activé sur l'ordinateur ; cette partie n'est pas annoncée comme opérationnelle.


### Première base native du compagnon FIFOU

Le dossier `desktop/fifou-companion` contient maintenant un premier squelette Tauri 2 / Rust multiplateforme :
- détection périodique des volumes amovibles via les informations du système ;
- événement de détection et demande de consentement dans l'interface locale ;
- autorisation/révocation locale ;
- aucune lecture de contenu ni aucun transfert réseau à ce stade.

L'interface et le code sont une base de développement, pas encore un installateur ni un agent connecté. L'appairage central, le trousseau macOS/Windows, l'enregistrement Supabase, le calcul des empreintes et la synchronisation sont les prochaines étapes. La compilation et les tests sur les deux systèmes restent à effectuer.


## Cerveau commun Mon Univers — FIFOU : parité fonctionnelle obligatoire

Mon Univers et FIFOU constituent **un seul système intelligent**, et non deux produits indépendants reliés par des passerelles facultatives.

- **Source de vérité commune :** les capacités, outils, intégrations, paramètres, préférences, connaissances opérationnelles et états fonctionnels sont définis dans les services centraux de Mon Univers. Il ne doit pas exister un catalogue parallèle propre à FIFOU ni une fonctionnalité réservée à une seule interface sans justification explicite.
- **Disponibilité dans les deux sens :** toute capacité ajoutée à Mon Univers doit être exposée à FIFOU dès qu'elle est techniquement utilisable par une IA ; toute capacité ajoutée à FIFOU doit être accessible depuis Mon Univers sous une forme d'interface, de commande ou de réglage adaptée. Une capacité peut avoir des modes d'interaction différents, mais pas des versions métier divergentes.
- **Parité réelle :** les deux interfaces utilisent les mêmes services, contrats d'API, règles métier, données centrales, préférences et contrôles d'accès. Une correction ou évolution du service partagé bénéficie aux deux sans réimplémentation indépendante.
- **Contexte partagé :** les changements validés dans l'un des deux environnements deviennent visibles à l'autre via les services centraux. Les historiques, préférences et états restent associés à l'utilisateur et soumis aux règles de confidentialité et de cloisonnement.
- **Droits identiques, jamais élargis :** FIFOU ne reçoit pas de privilèges implicites supplémentaires. Il agit avec l'identité, les autorisations et les confirmations requises pour l'utilisateur et le service concernés. Les opérations sensibles restent soumises aux contrôles définis par Mon Univers.
- **Expérience complémentaire :** Mon Univers permet à la personne d'utiliser directement les fonctions, de saisir, configurer et choisir ; FIFOU permet de les comprendre, les piloter et les automatiser par langage naturel ou voix. L'utilisateur n'est jamais obligé de passer par FIFOU pour utiliser une fonction disponible dans Mon Univers.
- **Registre de capacités unique :** chaque capacité possède un identifiant stable, une description, ses entrées/sorties, ses prérequis, ses autorisations, son état de disponibilité et ses tests. Les interfaces Mon Univers et FIFOU découvrent ce même registre ; les capacités indisponibles ou non autorisées sont signalées sans simulation.
- **Critère de livraison :** aucune nouvelle capacité n'est considérée terminée tant que son usage direct dans Mon Univers et son accès par FIFOU n'ont pas été vérifiés, ou que la raison technique documentée d'une différence d'interface n'est pas établie. Les tests de parité doivent couvrir les deux points d'entrée et vérifier qu'ils appellent le même service central.

Cette règle s'applique à toutes les fonctions existantes et futures, y compris la saisie intelligente, la correction et la prédiction de mots, la messagerie, les fichiers, les paramètres, les applications connectées et les automatisations.


## État technique de la parité — 8 décembre 2026

La première tranche de parité du registre central est maintenant implémentée et déployée :

- La table Supabase `public.ai_capability_catalog` contient 64 capacités activées, avec 64 identifiants uniques ; le contrôle a relevé zéro endpoint invalide et zéro schéma de paramètres invalide.
- `ai-chat` charge les déclarations depuis ce catalogue central à chaque initialisation du moteur. Le manifeste embarqué dans le code n'est plus la source de vérité.
- FIFOU et la console directe de Mon Univers passent par le même répartiteur `executeCapability`, avec les mêmes routes, niveaux de risque, contrôles d'accès par application et périmètres de disponibilité.
- L'action directe `execute_capability` est réservée au propriétaire de Mon Univers. Elle ne dépend pas de l'activation conversationnelle de FIFOU ; les écritures et suppressions exigent une confirmation explicite.
- `fifou-control` expose à Mon Univers les définitions complètes du catalogue : endpoint, nom de route, paramètres, version, portée, autorisation et risque.
- La console directe est intégrée à `assistant.html` : sélection de capacité, sélection de l'application cible lorsque nécessaire, paramètres et affichage du résultat.
- Vérification des correspondances entre catalogue et routes : 22/22 capacités `ai-tools`, 27/27 `ai-chat`, 7/7 GitHub, 7/7 Cloudflare et 1/1 moteur de doublons ; aucune route manquante ni route supplémentaire dans `ai-tools`.
- Déploiement Supabase du moteur et du tableau de pilotage confirmé ; le contrôle TypeScript GitHub est passé après correction de l'ordre d'initialisation.

**Limite à conserver clairement :** cette tranche établit la parité d'exécution des 64 capacités du catalogue. Elle ne prouve pas encore que toutes les fonctions métier présentes dans chaque écran de toutes les applications ont été ajoutées au registre, ni que chaque action a fait l'objet d'un test réel de bout en bout avec une session propriétaire. Le chantier reste ouvert jusqu'à cet audit fonctionnel complet.
