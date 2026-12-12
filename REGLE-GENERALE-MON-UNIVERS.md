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


## Cerveau commun Mon Univers — FIFOU : parité fonctionnelle obligatoire

Mon Univers et FIFOU constituent **un seul système intelligent**, et non deux produits indépendants reliés par des passerelles facultatives.

- **Source de vérité commune :** les capacités, outils, intégrations, paramètres, préférences, connaissances opérationnelles et états fonctionnels sont définis dans les services centraux de Mon Univers. Il ne doit pas exister un catalogue parallèle propre à FIFOU ni une fonctionnalité réservée à une seule interface sans justification explicite.
- **Disponibilité dans les deux sens :** toute capacité ajoutée à Mon Univers doit être exposée à FIFOU dès qu'elle est techniquement utilisable par une IA ; toute capacité ajoutée à FIFOU doit être accessible depuis Mon Univers sous une forme d'interface, de commande ou de réglage adaptée. Une capacité peut avoir des modes d'interaction différents, mais pas des versions métier divergentes.
- **Parité réelle :** les deux interfaces utilisent les mêmes services, contrats d'API, règles métier, données centrales, préférences et contrôles d'accès. Une correction ou évolution du service partagé bénéficie aux deux sans réimplémentation indépendante.
- **Contexte partagé :** les changements validés dans l'un des deux environnements deviennent visibles à l'autre via les services centraux. Les historiques, préférences et états restent associés à l'utilisateur et soumis aux règles de confidentialité et de cloisonnement.
- **Autorisation centrale automatique de FIFOU :** dès que l'accès de FIFOU à l'espace de travail Mon Univers est actif, FIFOU hérite automatiquement de toutes les autorisations centrales de Mon Univers sur toutes les applications existantes et futures. Il n'a pas besoin d'une autorisation IA séparée application par application ni d'une entrée de permission IA par application. Cette autorisation couvre lecture, création, modification, suppression et exécution des fonctions disponibles, sous réserve de l'identité propriétaire, des contrôles de sécurité centraux, des capacités réelles des fournisseurs et des règles de confirmation définies par le propriétaire dans Mon Univers. Les utilisateurs humains des applications restent soumis à leurs propres droits.
- **Expérience complémentaire :** Mon Univers permet à la personne d'utiliser directement les fonctions, de saisir, configurer et choisir ; FIFOU permet de les comprendre, les piloter et les automatiser par langage naturel ou voix. L'utilisateur n'est jamais obligé de passer par FIFOU pour utiliser une fonction disponible dans Mon Univers.
- **Registre de capacités unique :** chaque capacité possède un identifiant stable, une description, ses entrées/sorties, ses prérequis, ses autorisations, son état de disponibilité et ses tests. Les interfaces Mon Univers et FIFOU découvrent ce même registre ; les capacités indisponibles ou non autorisées sont signalées sans simulation.
- **Critère de livraison :** aucune nouvelle capacité n'est considérée terminée tant que son usage direct dans Mon Univers et son accès par FIFOU n'ont pas été vérifiés, ou que la raison technique documentée d'une différence d'interface n'est pas établie. Les tests de parité doivent couvrir les deux points d'entrée et vérifier qu'ils appellent le même service central.

Cette règle s'applique à toutes les fonctions existantes et futures, y compris la saisie intelligente, la correction et la prédiction de mots, la messagerie, les fichiers, les paramètres, les applications connectées et les automatisations.


## État technique de la parité — 8 décembre 2026

La première tranche de parité du registre central est maintenant implémentée et déployée :

- La table Supabase `public.ai_capability_catalog` contient 64 capacités activées, avec 64 identifiants uniques ; le contrôle a relevé zéro endpoint invalide et zéro schéma de paramètres invalide.
- `ai-chat` charge les déclarations depuis ce catalogue central à chaque initialisation du moteur. Le manifeste embarqué dans le code n'est plus la source de vérité.
- FIFOU et la console directe de Mon Univers passent par le même répartiteur `executeCapability`, avec les mêmes routes, niveaux de risque, contrôles centraux et périmètres techniques de disponibilité. Pour FIFOU propriétaire, l'accès aux applications enregistrées provient de la liaison centrale Mon Univers et non de permissions IA propres à chaque application. Les droits des utilisateurs humains restent contrôlés séparément par `app_access`.
- L'action directe `execute_capability` est réservée au propriétaire de Mon Univers. Elle ne dépend pas de l'activation conversationnelle de FIFOU ; les écritures et suppressions exigent une confirmation explicite.
- `fifou-control` expose à Mon Univers les définitions complètes du catalogue : endpoint, nom de route, paramètres, version, portée, autorisation et risque.
- La console directe est intégrée à `assistant.html` : sélection de capacité, sélection de l'application cible lorsque nécessaire, paramètres et affichage du résultat.
- Vérification des correspondances entre catalogue et routes : 22/22 capacités `ai-tools`, 27/27 `ai-chat`, 7/7 GitHub, 7/7 Cloudflare et 1/1 moteur de doublons ; aucune route manquante ni route supplémentaire dans `ai-tools`.
- Déploiement Supabase du moteur et du tableau de pilotage confirmé ; le contrôle TypeScript GitHub est passé après correction de l'ordre d'initialisation.

**Limite à conserver clairement :** cette tranche établit la parité d'exécution des 64 capacités du catalogue. Elle ne prouve pas encore que toutes les fonctions métier présentes dans chaque écran de toutes les applications ont été ajoutées au registre, ni que chaque action a fait l'objet d'un test réel de bout en bout avec une session propriétaire. Le chantier reste ouvert jusqu'à cet audit fonctionnel complet.

## Liaison vocale propriétaire–FIFOU et continuité inter-applications

- **Appairage unique :** le propriétaire établit une seule fois la liaison avec FIFOU au moyen de la phrase secrète ou du mot de passe oral qu'il choisit. Cette liaison est rattachée à son identité centrale Mon Univers, jamais à une application particulière.
- **Portée de la liaison :** après validation de cette liaison, FIFOU agit dans toutes les applications enregistrées dans Mon Univers en utilisant les droits centraux du propriétaire. Il ne redemande pas un mot de passe à chaque ouverture d'application et ne crée pas de compte secondaire.
- **Même autorité partout :** chaque application reçoit une session centrale identifiant le propriétaire et l'application cible. FIFOU propriétaire conserve l'autorité centrale sur toutes les applications enregistrées ; le routage vers une application limite le contexte et les données de l'opération, pas l'autorité de FIFOU. Une application ne peut ni augmenter les droits d'un utilisateur humain, ni créer une identité concurrente, ni contourner les confirmations centrales.
- **Protection du secret oral :** la phrase ou le mot de passe oral ne doit jamais être transmis aux applications, au modèle d'IA, aux journaux ou stocké en clair. La vérification et la révocation de l'appairage doivent être gérées par un service central sécurisé de Mon Univers. L'audio brut n'est pas conservé pour cette vérification.
- **Révocation centrale :** le propriétaire peut désactiver la liaison FIFOU depuis Mon Univers. La révocation doit s'appliquer à toutes les applications et sessions dérivées, sans devoir intervenir application par application.
- **Données confinées :** les applications restent des interfaces de travail. Toute donnée créée, importée ou modifiée est rattachée à l'espace logique du propriétaire dans Mon Univers et stockée dans l'infrastructure centrale autorisée. Une application ne doit pas exporter ou conserver une copie indépendante hors de cet espace, sauf export explicitement demandé par le propriétaire.
- **Enregistrement des applications futures :** l'ajout d'une application au registre central doit automatiquement la rendre compatible avec la session Mon Univers, l'accès central de FIFOU propriétaire et les services de données centraux, sans autorisation IA par application. L'enregistrement ne donne aucun droit supplémentaire aux utilisateurs humains : leurs droits viennent exclusivement des attributions centrales définies par le propriétaire.
- **Condition de livraison :** tester une seule liaison propriétaire–FIFOU, puis vérifier son fonctionnement dans plusieurs applications sans nouvel appairage, la révocation globale, l'isolation entre propriétaires et la conservation des données dans l'espace Mon Univers. Ne pas déclarer cette architecture opérationnelle tant que ces tests ne sont pas passés.
