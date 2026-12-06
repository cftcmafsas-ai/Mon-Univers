# Architecture universelle FIFOU — Mon Univers

> Document de conception initial. Cette branche est un espace de préparation : aucun changement de production ni aucune migration de données n'est effectué par ce document.

## 1. Vision et règle fondatrice

FIFOU est l'intelligence artificielle centrale de Mon Univers. Mon Univers est le centre unique de l'écosystème numérique.

**Toute capacité ajoutée à Mon Univers doit être intégrée au socle universel et mise à disposition de toutes les applications existantes et futures, sans exception de principe.** Cela inclut les capacités d'intelligence, les outils, programmes, moteurs, automatisations, interfaces communes, services et améliorations techniques, même lorsqu'une application n'en a pas d'usage habituel.

Les applications sont des interfaces spécialisées du même environnement. Elles ne développent pas de versions autonomes ou réduites de FIFOU.

Cette règle s'applique également aux services extérieurs connectés à Mon Univers : Facebook, Instagram, Freebox et autres opérateurs, plateformes, applications et services qui seront ajoutés ultérieurement.

## 2. Modèle universel en couches

1. **FIFOU Core** — compréhension, raisonnement, dialogue, planification, anticipation, mémoire autorisée, coordination et vérification des résultats.
2. **Catalogue universel des capacités** — registre versionné et descriptif de toutes les capacités, outils, programmes, modèles et automatisations disponibles.
3. **Moteur d'exécution** — exécution contrôlée des outils, tâches, workflows et opérations multi-applications.
4. **Passerelle universelle d'applications** — contrat et SDK communs permettant à toute application actuelle ou future de charger le socle complet.
5. **Gestionnaire universel de connecteurs** — connexions centralisées aux services externes, avec adaptateurs propres à chaque fournisseur.
6. **Services centraux Mon Univers** — identité, sessions, permissions, données, fichiers, contacts, préférences, recherche, journalisation, notifications et synchronisation.
7. **Distribution et mises à jour** — versionnement, compatibilité, activation et diffusion des nouvelles capacités à toutes les applications.

## 3. Diffusion universelle

- Chaque application inscrite dans le registre central reçoit le même catalogue complet et le même contrat d'accès FIFOU.
- Toute nouvelle capacité publiée dans le catalogue est découverte automatiquement par toutes les applications, sans intégration spécifique répétée.
- Toute nouvelle application est raccordée au socle universel dès sa création ou son enregistrement, au moyen du modèle d'intégration commun.
- Les applications conservent leurs fonctions métier et leur identité visuelle, mais pas une intelligence centrale différente.
- Une capacité peut être affichée ou invoquée depuis n'importe quelle application. Son exécution utilise le contexte et les droits réels de l'utilisateur, de l'application et du service cible.
- Une capacité externe indisponible ou non autorisée reste visible dans le catalogue avec son état exact et les étapes nécessaires ; elle ne doit jamais être simulée.

## 4. Services externes et connecteurs

Les fournisseurs sont connectés une seule fois depuis Mon Univers au moyen de leurs mécanismes officiels : OAuth, API, autorisations, scopes et procédures de validation.

Le connecteur central expose les capacités réellement prises en charge par le fournisseur. Les applications peuvent toutes les découvrir et les utiliser via FIFOU, selon les permissions accordées.

Exemples : Facebook, Instagram, WhatsApp, Google, YouTube, Microsoft, Freebox, Free Mobile, opérateurs télécoms, services domotiques et futures plateformes.

Un fournisseur ne devient pas automatiquement entièrement pilotable du seul fait qu'il apparaît dans le catalogue : les API publiques, les contrats, les validations du fournisseur, le matériel compatible et les autorisations de l'utilisateur déterminent les actions réelles.

## 5. Contrat commun de capacité

Chaque capacité doit déclarer au minimum :
- identifiant stable et nom lisible ;
- description et exemples d'utilisation ;
- catégorie et fournisseur éventuel ;
- version, compatibilité et statut ;
- schéma d'entrée et de sortie ;
- applications et contextes où elle est disponible (par défaut : toutes) ;
- permissions requises et périmètre des données ;
- niveau de risque : lecture, écriture, publication, partage ou suppression ;
- exigences de confirmation ;
- dépendances, limites API et état de configuration ;
- journalisation, erreurs et procédure de vérification du résultat.

Le catalogue est la source de vérité. Les applications ne maintiennent pas chacune une copie indépendante de la liste des outils.

## 6. FIFOU : comprendre, anticiper et agir

FIFOU doit pouvoir :
- comprendre une demande formulée en langage naturel, texte ou voix ;
- consulter les informations autorisées dans toutes les applications ;
- relier les informations entre applications lorsque les permissions le permettent ;
- anticiper les échéances, incohérences, besoins et problèmes probables ;
- proposer des plans et automatisations ;
- exécuter des workflows traversant plusieurs applications et services ;
- vérifier les résultats et expliquer les limites ou échecs ;
- apprendre des préférences et méthodes confirmées, sans transformer une mémoire en autorisation.

L'anticipation doit être explicable et contrôlable. Les actions à fort impact, les envois, publications, achats, partages, changements de configuration et suppressions restent soumis aux confirmations définies par la politique de sécurité.

## 7. Sécurité et limites non négociables

- Les capacités sont universellement disponibles dans le catalogue, mais l'accès aux données et l'exécution sont toujours contrôlés.
- Aucune permission n'est élargie automatiquement parce qu'une application reçoit une nouvelle capacité.
- Les secrets et jetons externes restent côté serveur dans un stockage sécurisé ; aucun mot de passe externe en clair ne doit être demandé ou transmis au modèle.
- Respect strict du cloisonnement utilisateur, application et fournisseur.
- Respect des API officielles, scopes, quotas, consentements et conditions des plateformes.
- Journalisation des actions, vérification des résultats, révocation des accès et gestion des erreurs.
- Aucune promesse de contrôle total d'un service lorsque son API ou son matériel ne le permet pas.

## 8. État de départ constaté dans le dépôt

Le dépôt et le projet Supabase central possèdent déjà des briques à réutiliser :
- ai-chat, ai-tools, ai-trust, ai-jobs-runner ;
- service-connections et public.service_connections ;
- managed_apps et app_access ;
- app-records, app-preferences, app-storage, central-contacts ;
- le registre de données et de préférences applicatives.

La branche prototype/fifou-universal-core prépare la première évolution :
- migration additive créant public.ai_capability_catalog avec RLS activée, aucun accès direct anon/authenticated et lecture réservée au service_role ;
- reprise des 43 outils du manifeste existant, chacun déclaré avec availability_scope = ['*'] ;
- ai-chat lit désormais le catalogue central en base au lieu d'utiliser son manifeste embarqué ;
- nouvelle Edge Function ai-capabilities pour remettre le catalogue complet à une application authentifiée et autorisée ;
- nouveau fichier fifou-sdk.js pour que les applications puissent découvrir et actualiser les capacités sans copier leur catalogue.

Ces changements sont préparés sur la branche prototype. La migration additive du catalogue a ensuite été appliquée au projet Supabase central et vérifiée : 43 capacités activées, toutes en portée universelle, version 2.4 ; RLS activée, aucune politique client et aucun droit direct accordé à anon/authenticated. Aucune fonction Edge modifiée n'a été déployée et aucune interface d'application n'a encore été raccordée. L'activation applicative reste donc en attente : déployer les fonctions après contrôle, puis raccorder les applications.

Les documents de connecteurs indiquent déjà plusieurs intégrations externes, mais aussi des limites explicites. Leur présence dans le registre ne prouve pas que toutes les actions d'un fournisseur sont disponibles.

## 9. Ordre de réalisation

### Phase A — Audit et contrat
1. Cartographier toutes les fonctions IA, outils, manifestes, permissions, mémoires, automatisations et connecteurs déjà présents.
2. Vérifier les règles RLS, les contrôles d'accès, la confirmation des actions et la journalisation.
3. Définir le contrat de capacité et le catalogue universel versionné.
4. Définir le contrat de passerelle/SDK commun pour toutes les applications et le modèle d'intégration des futures applications.

### Phase B — FIFOU Core
1. Unifier l'identité et le prompt système sous le nom FIFOU.
2. Faire lire à l'orchestrateur le catalogue central plutôt qu'un manifeste embarqué statique.
3. Unifier la découverte et l'exécution des outils, avec vérification des droits à chaque action.
4. Ajouter la coordination multi-applications et le suivi des tâches.

### Phase C — Diffusion universelle
1. Raccorder Mon Univers au contrat universel.
2. Raccorder chaque application existante au même SDK et au même catalogue complet.
3. Fournir un modèle prêt à l'emploi pour toute application future.
4. Tester qu'une capacité de test ajoutée une seule fois devient visible dans toutes les applications.

### Phase D — Connecteurs et anticipation
1. Normaliser les connecteurs externes et leurs états réels.
2. Étendre les intégrations selon les API disponibles, en commençant par les besoins prioritaires.
3. Ajouter les automatismes proactifs avec préférences, seuils, notifications et confirmations.
4. Mesurer les performances, la fiabilité et la sécurité de bout en bout.

## 10. Avancement de la première étape

- [x] Créer une branche prototype dédiée.
- [x] Préparer le catalogue central et reprendre les 43 outils existants.
- [x] Préparer le chargement dynamique du catalogue dans ai-chat.
- [x] Préparer la passerelle authentifiée ai-capabilities.
- [x] Préparer le SDK commun fifou-sdk.js.
- [x] Appliquer la migration additive au projet central et vérifier les 43 entrées ainsi que les protections RLS.
- [ ] Déployer et tester ai-chat et ai-capabilities.
- [ ] Raccorder les applications existantes au SDK commun.
- [ ] Tester l'arrivée d'une nouvelle capacité et d'une nouvelle application.

## 11. Critères d'acceptation

Le socle ne sera déclaré universel que lorsque :
- chaque application existante charge le même catalogue complet ;
- une nouvelle capacité ajoutée au centre devient disponible partout sans réécriture applicative ;
- une nouvelle application peut être raccordée avec le modèle commun ;
- FIFOU peut coordonner une tâche multi-applications avec les permissions appropriées ;
- les connecteurs externes affichent précisément les fonctions réellement disponibles ;
- les révocations et changements de permissions sont respectés immédiatement ou dans le délai technique documenté ;
- les tests confirment qu'aucune donnée ni fonctionnalité existante n'a été perdue.

## Installation autonome de logiciels et d'applications

FIFOU doit pouvoir installer, configurer, mettre à jour et désinstaller des logiciels ou applications sur les appareils et systèmes reliés à Mon Univers, dans les limites techniques et légales de chaque plateforme.

### Autorisation propriétaire–FIFOU

- Prévoir une procédure d'activation explicite d'une autorisation propriétaire–FIFOU, avec authentification forte et vérification de l'identité du propriétaire.
- Le secret propriétaire ne doit jamais être stocké en clair, transmis au modèle IA, ajouté aux journaux, ni réutilisé comme mot de passe administrateur du système.
- Utiliser des jetons d'autorisation courts, révocables, limités à un appareil, une catégorie d'opérations et une durée, conservés dans le coffre-fort sécurisé.
- Le propriétaire peut suspendre ou révoquer cette autorisation à tout moment.
- L'autorisation générale permet à FIFOU d'effectuer seul les installations courantes qui respectent la politique définie, sans redemander une confirmation à chaque étape.
- Les opérations sensibles ou hors politique (logiciel payant, abonnement, droits administrateur, pilote système, extension privilégiée, suppression de données, accès à des données privées, changement de sécurité) nécessitent une confirmation spécifique du propriétaire.
- Les demandes natives du système d'exploitation, de l'App Store, de Google Play, d'un administrateur ou d'un fournisseur ne peuvent pas être contournées par FIFOU.

### Agent local et flux d'installation

L'installation ne doit pas être exécutée directement par le modèle dans le navigateur. Prévoir un agent local officiel et authentifié sur chaque appareil compatible, relié au moteur central FIFOU par un canal sécurisé. L'agent applique une liste d'opérations autorisées et renvoie un résultat vérifiable.

Flux attendu :
1. Le propriétaire demande à FIFOU d'installer un logiciel.
2. FIFOU identifie l'application, l'éditeur, la plateforme, la source officielle et la compatibilité.
3. FIFOU vérifie la signature, le certificat, l'intégrité, la provenance, la réputation et les permissions demandées.
4. FIFOU annonce les éventuels coûts, abonnements, permissions sensibles et redémarrages.
5. Il vérifie la politique d'autorisation propriétaire–FIFOU et obtient les confirmations supplémentaires requises.
6. L'agent local télécharge depuis une source officielle, vérifie le paquet et exécute l'installation autorisée.
7. FIFOU vérifie l'installation, la version, le lancement et les erreurs, puis rend compte au propriétaire.
8. Il enregistre un journal d'audit sans secrets et propose une procédure de retour arrière lorsque celle-ci existe.

### Compatibilité et limites

- macOS, Windows et Linux : installations possibles via un agent local signé, les gestionnaires de paquets et les installateurs officiels, selon les droits disponibles.
- Android : installations par Google Play ou sources officielles autorisées ; les installations hors boutique dépendent des réglages et confirmations Android.
- iPhone et iPad : FIFOU peut rechercher, préparer et guider l'installation ; iOS/iPadOS impose les limites d'Apple et ne permet pas une installation universelle silencieuse par un agent tiers.
- Téléviseurs, Freebox et autres appareils connectés : seulement les applications, paquets et commandes exposés officiellement par le fabricant ou une API autorisée.
- Les logiciels piratés, contrefaits, non vérifiés, malveillants ou dont l'origine ne peut pas être établie sont refusés.

### Statut de cette capacité

Cette capacité est inscrite dans l'architecture cible. Elle n'est pas encore implémentée : aucun agent local n'est installé, aucun mot de passe propriétaire–FIFOU n'est créé par cette modification et aucune installation réelle n'est autorisée à ce stade. Sa réalisation nécessitera un agent distinct pour chaque système compatible, un coffre-fort de secrets, une politique d'autorisation et des tests de sécurité.

## 12. Règle de conservation

Aucune donnée, application, connexion, table, fonction ou stockage existant ne doit être supprimé ou migré pendant les phases d'audit et de conception. Toute migration ultérieure doit être non destructive, vérifiée et autorisée selon les règles générales de Mon Univers.
