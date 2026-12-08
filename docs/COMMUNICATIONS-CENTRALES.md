# Architecture centrale des communications — Mon Univers

## Décision d'architecture

Mon Univers est le centre de contrôle, l'unique source de vérité et le point de coordination de tout l'écosystème. Il centralise les contacts, communications, pièces jointes, comptes connectés, préférences linguistiques, autorisations, historiques, sécurité et paramètres communs. Mon Nuage, Ma Gestion Web, GoPro, Ma Musique, Guérisseur de l'Âme, Espace Créatif et toute autre application créée ou autorisée sont des applications clientes de cet écosystème : aucune ne devient propriétaire de ces données centrales ni ne crée de système parallèle. Mon Univers transmet et synchronise les informations vers toutes les applications concernées, selon les droits, besoins fonctionnels et autorisations de chaque application et de chaque utilisateur. Les applications peuvent enrichir les données centrales par les services authentifiés de Mon Univers ; les changements validés deviennent ensuite disponibles aux autres applications autorisées. La circulation est bidirectionnelle au niveau des contributions, mais Mon Univers conserve la gouvernance, la source de vérité et la politique d'accès.

Le Téléphone, Messages et Contacts sont trois vues d'un même système de communication. Ils peuvent avoir des pages distinctes, mais ils partagent les mêmes contacts, événements, conversations, fichiers et autorisations.

## Socle existant à réutiliser

- `public.central_contacts` : carnet d'adresses central, avec numéros, adresses e-mail, liens sociaux et fusion de contacts.
- `mail-hub` et les tables `mail_connections`, `mail_messages`, `mail_attachments`, `mail_folders` : comptes et courriels centralisés. Gmail et Microsoft ont des flux OAuth codés ; les autres fournisseurs restent limités aux capacités effectivement disponibles.
- `service-connections` et `public.service_connections` : connexions OAuth officielles et métadonnées des fournisseurs. WhatsApp personnel n'est pas une API de synchronisation des conversations ; WhatsApp Business est distinct et soumis aux permissions Meta.
- `app-storage` et le bucket privé central `mon-univers` : fichiers et pièces jointes.
- `app-records` et `app-preferences` : données structurées et préférences centrales.

Ne pas dupliquer ces systèmes, ni créer de projet Supabase ou de bucket supplémentaire.

## Portée de l'écosystème et propagation des données

Cette architecture n'est pas une fonctionnalité de Mon Nuage. Elle appartient à Mon Univers et s'applique à l'ensemble des applications présentes et futures qui en ont besoin. Mon Univers expose des services centraux versionnés et authentifiés ; chaque application déclare les domaines de données nécessaires et reçoit uniquement les informations autorisées. Les mises à jour doivent être propagées de manière cohérente, traçable et idempotente, avec gestion des conflits, suppression/rectification et révocation des accès. Les interfaces restent adaptées à chaque application, mais elles partagent les mêmes données centrales et règles de sécurité. Une panne ou une indisponibilité d'une application cliente ne doit pas créer une divergence de données ni empêcher les autres applications d'utiliser leurs services autorisés.

## API centrale de communication

La fonction Edge `communication-hub` vérifie le JWT et le droit d'accès à l'application via `app_access`, puis exige une portée explicite dans `app_service_permissions` (`communications.read` pour les consultations, `communications.write` pour les créations et modifications). Après ces contrôles, elle utilise un client serveur privilégié ; chaque requête de données doit donc filtrer explicitement `owner_id` avec l'identifiant de l'utilisateur vérifié. La migration `20261207210000_communication_api_lockdown.sql` retire les droits directs `anon`/`authenticated` sur les tables de communication et réserve leur accès au service central. Les premières actions disponibles dans le code sont : `list`, `get`, `create`, `contact-timeline`, `link-contact`, `unlink-contact` et `update-status`. L'API ne permet pas à une application cliente de choisir `owner_id` : il est toujours dérivé de la session vérifiée. Le déploiement, l'application des migrations et les tests inter-applications restent à effectuer dans un environnement de test avant toute mise en production.

## Modèle fonctionnel unifié

Chaque événement de communication doit pouvoir être relié à un ou plusieurs contacts et apparaître dans une chronologie commune.

Canaux prévus :
- téléphone, appel vidéo, messagerie vocale ;
- message instantané, SMS/RCS lorsque le réseau et les autorisations le permettent ;
- courrier électronique personnel ou professionnel ;
- message provenant d'un service externe officiellement connecté ;
- partage de fichier ou événement associé à une communication.

Types d'événements : appel entrant/sortant/manqué, message reçu/envoyé, courriel reçu/envoyé, vocal, transcription, résumé, pièce jointe partagée, transfert ou événement de livraison.

Chaque fiche contact présente des vues filtrées : appels, messages instantanés, courriels, vocaux, événements et fichiers échangés. La chronologie générale permet de retrouver les échanges par date, canal, sens, état et pièce jointe. Les fichiers restent stockés une seule fois dans le bucket central ; les événements ne conservent que leurs références sécurisées.

Les courriels déjà stockés dans `mail_messages` ne doivent pas être recopiés dans une deuxième table de messages. Ils seront référencés dans l'index d'activité central par leur identifiant source. Les futures conversations instantanées et les événements d'appel utiliseront le modèle d'événements central.

## Contacts enrichis et changements de coordonnées

Un nouveau numéro ou une nouvelle adresse détectés dans une transcription constituent d'abord une observation à vérifier. Le système peut comparer avec les contacts existants et proposer une mise à jour. Il ne doit pas remplacer automatiquement les coordonnées sur la seule base d'une phrase prononcée ou d'un numéro affiché, car l'identité de l'appelant peut être usurpée.

Après vérification suffisante (confirmation par un canal déjà fiable, validation du propriétaire du carnet ou autre facteur sécurisé), le nouveau numéro devient le numéro actuel et l'ancien reste dans l'historique du contact.

Les résultats de recherche inversée doivent indiquer la source, la date et le niveau de confiance. Les sources sociales ne sont consultées que via des données publiques ou des API officielles autorisées ; aucun contournement de la confidentialité de Facebook, WhatsApp, Instagram ou d'un autre service.

## Filtrage des appels indésirables

Les numéros confirmés comme fraude ou spam peuvent être classés automatiquement et rejetés lorsque l'appel passe par une capacité téléphonique effectivement contrôlée par Mon Nuage. Un numéro simplement inconnu ne doit pas être supprimé automatiquement. Les éléments rejetés restent consultables dans une corbeille catégorisée et restaurable.

Une application web ne peut pas bloquer à elle seule un appel entrant du réseau mobile natif. Le blocage au niveau opérateur ou système nécessite les capacités natives de l'appareil ou une interconnexion téléphonique compatible. Aucun blocage ne sera annoncé comme opérationnel sans ce contrôle réel.

## Traduction bidirectionnelle

La langue principale du compte détermine la traduction affichée des messages entrants. Le texte original est conservé. L'utilisateur peut ajouter plusieurs langues alternatives et basculer l'affichage d'un message entre elles.

Pour répondre, l'utilisateur écrit dans la langue de son choix ; le message est traduit vers la langue préférée du destinataire avant envoi. L'original rédigé, la traduction envoyée et la langue cible sont conservés avec le message. Cette fonction s'applique aux messages et courriels, puis aux transcriptions et sous-titres lorsque les capacités techniques le permettent.

## Appels, médias et enregistrements

L'interface doit permettre d'ouvrir la conversation et les fichiers du contact pendant un appel. Les pièces jointes reçues ou envoyées sont consultables sans quitter la communication, sous réserve des capacités de lecture simultanée de l'appareil et de la bande passante.

Les messages vocaux envoyés dans une conversation Mon Nuage sont stockés une seule fois dans le stockage privé central Mon Univers, référencés dans le message et dans la chronologie des communications, puis lus au moyen d'un lien temporaire signé après vérification de l'appartenance à la conversation. Une transcription est produite côté serveur par Gemini à partir du fichier audio privé ; la clé du fournisseur reste exclusivement côté serveur. Le traitement par Gemini est indiqué à l'utilisateur. Si le service de transcription est indisponible, le message vocal reste envoyable et l'absence de transcription est signalée clairement. Un message vocal envoyé par l'utilisateur n'autorise pas l'enregistrement des voix des autres participants ni celui d'un appel téléphonique. L'enregistrement des appels reste soumis à un dispositif natif ou fournisseur compatible et au consentement requis.

Les enregistrements, transcriptions, traductions et résumés d'appels sont optionnels et soumis à l'information, au consentement et aux obligations applicables. Aucun enregistrement silencieux. Les métadonnées de consentement et les droits d'accès doivent être traçables.

## Reconnaissance vocale et sécurité

La ressemblance d'une voix avec celle d'un contact peut uniquement constituer un indice complémentaire. Elle ne prouve pas l'identité : enregistrements, clonage vocal et deepfakes peuvent tromper un modèle. Toute biométrie vocale est désactivée par défaut, exige un consentement explicite et une analyse de conformité RGPD avant activation. Ne jamais stocker de voix brute ou d'empreinte biométrique sans nécessité démontrée, base légale, durée de conservation et contrôle utilisateur. La confirmation d'identité repose sur plusieurs facteurs indépendants, pas sur la voix seule.

## Interopérabilité et limites

Le logiciel préparera des adaptateurs et des contrats d'intégration pour les standards de communication. Les capacités réelles restent conditionnées par les API officielles, les permissions et les réseaux. Les appels vers les numéros fixes et mobiles du monde entier nécessitent une interconnexion téléphonique autorisée ou une capacité native de l'appareil ; la centralisation Supabase ne remplace pas un réseau téléphonique. Aucun fournisseur ne sera souscrit ou configuré dans le cadre de ce chantier sans décision distincte.

## Séquence de réalisation

1. Index d'activité et liens contact-communication dans Mon Univers, sans dupliquer les courriels existants.
2. API centrale authentifiée `communication-hub` pour consulter, créer et relier les événements aux contacts.
3. Raccordement du courrier existant et de ses pièces jointes à la chronologie.
4. Modèle de conversations instantanées et d'événements téléphoniques.
5. Traduction bidirectionnelle, transcriptions et résumés avec réglages et consentements.
6. Identification des numéros, réputation anti-spam et observations de changement de coordonnées.
7. Interfaces Téléphone / Messages / Contacts dans les applications autorisées, en commençant par l'application retenue pour la première intégration.
8. Propagation et synchronisation vers toutes les applications concernées de l'écosystème Mon Univers, puis tests de sécurité, RLS, permissions, synchronisation, pièces jointes, appareils et déploiement.

## Règles de livraison

- Travail sur une branche dédiée ; ne pas modifier `main` pendant la préparation.
- GitHub et Cloudflare uniquement pour les applications ; fonctions et migrations Supabase versionnées dans ce dépôt.
- Toute migration doit être testée avant publication. Ne pas appliquer de migration de production depuis la branche de travail.
- Toute fonction annoncée comme disponible doit avoir été testée de bout en bout ; sinon elle reste clairement indiquée comme préparée ou en attente d'une capacité externe.

## Détection IA de voix et protection contre les fraudes

### Voix synthétiques / clonées
Le système doit analyser les vocaux et les flux audio autorisés pour détecter les indices de synthèse, clonage, rejeu ou manipulation. Le verdict est un niveau de risque, jamais une preuve d'identité ni une garantie d'authenticité. La comparaison à une voix de référence est désactivée par défaut, ne peut être activée qu'avec un consentement explicite et une analyse RGPD dédiée. Aucun gabarit vocal biométrique n'est stocké dans la fondation actuelle. Une décision sensible combine plusieurs signaux indépendants et propose une vérification alternative.

### Courriels, liens, pages et pièces jointes
Avant d'afficher ou d'ouvrir un contenu, prévoir une analyse de réputation des expéditeurs et domaines, inspection des URL et redirections, vérification des certificats et domaines ressemblants, analyse des pièces jointes et archives, détection de phishing, malware, QR codes malveillants, pages de collecte d'identifiants et contenus vidéo/audio suspects. Les aperçus distants, scripts et contenus actifs ne sont pas exécutés avant validation. Les éléments à risque élevé sont bloqués ou mis en quarantaine ; les verdicts incertains restent isolés et peuvent être réexaminés. Les faux positifs doivent pouvoir être signalés et restaurés par l'utilisateur.

La table `communication_security_scans` conserve le verdict, le score, les catégories de détection, l'action prise, le hash facultatif et la référence de l'objet. Elle ne stocke pas de copie du fichier analysé ni de biométrie vocale.

### État opérationnel
Le registre des résultats et les politiques de sécurité sont préparés dans cette branche. Aucun moteur antivirus, service de réputation d'URL, modèle de détection de voix synthétique ou fournisseur de renseignement n'est encore configuré. Tant que les moteurs ne sont pas sélectionnés, raccordés et testés, il ne faut pas afficher la protection comme active ni bloquer automatiquement sur la base d'un résultat inexistant. Les règles doivent être fail-safe : quarantaine des contenus non analysés dans les flux contrôlés par l'application, avec possibilité de revue.

## Interface unifiée Messages de Mon Nuage — chantier en cours

La navigation de Mon Nuage place désormais Contacts, Téléphone, Messages, Photos et Collections dans cet ordre. Contacts lit le carnet central et présente une fiche par personne. Les historiques sont séparés dans la fiche : SMS, conversations, courriels, appels et enregistrements des communications.

L'application Messages conserve une seule zone de rédaction. Le SMS est le mode par défaut ; l'utilisateur peut choisir une conversation interne ou un courriel. Le courriel utilise les comptes et les messages du service central `mail-hub`, les signatures stockées dans `messagerie_preferences`, et les champs destinataire, copie et objet. Le service `mail-hub` accepte désormais les destinataires en copie (CC) pour Gmail, Microsoft et Yahoo. Les courriels envoyés par cette interface sont également référencés dans la chronologie de communication et reliés à la fiche contact sélectionnée.

Les intentions SMS et appels préparés depuis le navigateur sont enregistrées comme événements en attente, sans les présenter comme des envois ou appels confirmés. Les événements sont reliés au contact lorsqu'il est sélectionné. Les conversations internes sont également référencées dans la chronologie centrale.

Le service central `mail-hub` indexe également les courriels entrants et sortants dans `communication_events` à partir de leur identifiant `mail_messages`, sans recopier le corps complet du courriel. Les participants sont associés aux fiches `central_contacts` par correspondance exacte de l'adresse e-mail. La référence `mail-message:<id>` est idempotente grâce à l'index unique central. Les vues autorisées lisent l'historique partagé quel que soit le site d'origine ; `source_app` conserve la provenance, mais ne cloisonne pas la chronologie d'un contact.

**Éléments qui restent à valider avant toute mise en production :**
- Appliquer et tester la migration de permissions `mon-nuage` pour Contacts et Communications.
- Vérifier de bout en bout la lecture, la synchronisation et l'envoi des courriels sur les fournisseurs réellement connectés.
- Raccorder les courriels entrants à la fiche contact sans créer de doublons dans la chronologie.
- Migrer les réglages de connexion OAuth et leurs URI de retour de l'ancienne interface NAVE vers Messages ; conserver l'ancienne interface tant que ce test n'est pas réussi.
- Raccorder l'enregistrement audio, les messages vocaux et les transcriptions à des capacités natives ou fournisseurs compatibles, avec consentement et contrôles d'accès. Une interface web seule ne peut pas enregistrer silencieusement les appels du réseau téléphonique.

Cette tranche est versionnée dans des branches de travail. Elle n'est pas déclarée déployée ni validée en production.

## Retrait de l'interface Messagerie NAVE

L'interface de messagerie NAVE sera retirée lorsque l'interface Messages unifiée de Mon Nuage sera prête et que les URI de redirection OAuth auront été basculées et vérifiées. Cela concerne les écrans historiques `messagerie.html` et `messagerie/index.html`, pas les services centraux.

À conserver impérativement :
- Edge Function `mail-hub` ;
- tables `mail_connections`, `mail_folders`, `mail_messages`, `mail_attachments`, `mail_sync_runs`, `mail_oauth_states`, `messagerie_preferences` ;
- jetons OAuth chiffrés, synchronisation, envoi et historique des comptes ;
- Worker NAVE navigateur `nave-worker`, son domaine et son workflow, qui sont distincts de l'application de messagerie.

Avant de retirer les pages NAVE, déplacer les redirections OAuth Google et Microsoft de `https://mon-univers.rodolphetorrestirado.com/messagerie.html` vers la nouvelle page Messages centrale, puis tester connexion, retour OAuth, synchronisation, lecture, envoi et pièces jointes. Ne pas supprimer les tables, les comptes connectés, les jetons ou les données. Ne pas supprimer le Worker navigateur NAVE.

La suppression des anciennes pages doit être faite dans une livraison séparée après validation du remplacement dans Mon Nuage ; jusque-là, elles restent disponibles pour éviter de casser l'accès aux boîtes mail.


## Gouvernance centrale obligatoire

Les fonctions communes (communication, contacts, identité, fichiers, sécurité, traduction, préférences et historique) sont conçues, maintenues et gouvernées dans Mon Univers. Mon Nuage n'est pas le hub technique et ne reçoit pas de privilège particulier sur les autres applications. Ma Gestion Web et toutes les applications présentes ou futures peuvent consommer les mêmes services centraux selon leurs autorisations. Toute nouvelle fonctionnalité commune doit être ajoutée d'abord au socle Mon Univers, puis exposée aux applications concernées par des contrats d'API stables. Les données ne sont pas dupliquées dans chaque application ; seules les vues, caches temporaires explicitement nécessaires et références contrôlées sont admis.


## Gouvernance des autorisations applicatives

La fonction Edge `manage-app-service-permissions` est réservée à l'administrateur de Mon Univers. Elle permet de consulter les applications enregistrées et leurs portées, d'accorder ou de révoquer explicitement `communications.read` et `communications.write`. La cible doit être une application déjà enregistrée sous le même propriétaire. Les autorisations sont stockées dans `app_service_permissions` ; aucune application ne peut s'accorder elle-même des droits par cet endpoint. Les interfaces Mon Univers pourront utiliser cette API pour présenter un écran de gestion des accès par application.


La gouvernance des autorisations couvre désormais les six portées prévues par le schéma : `communications.read`, `communications.write`, `contacts.read`, `contacts.write`, `security_scans.read` et `security_scans.write`. Leur activation dans l'interface et leur consommation par chaque API restent des étapes distinctes : une portée accordée n'active pas à elle seule une intégration qui n'existe pas encore.

## API centrale Contacts

La fonction Edge contacts-hub expose les opérations list, get, create, update et archive du carnet central_contacts. Chaque appel vérifie le JWT, l'accès de l'application (app_access), puis la portée contacts.read ou contacts.write. Toutes les lectures et écritures sont filtrées par le propriétaire authentifié. L'archivage conserve les fiches ; aucune suppression physique n'est exposée. L'API est versionnée et inscrite aux contrôles de type et au workflow de déploiement, mais n'est pas encore déployée.