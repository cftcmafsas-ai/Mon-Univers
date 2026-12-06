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
6. **Services centraux Mon Univers** — identité, sessions, permissions, données, fichiers, contacts, préférences et mémoire évolutive à portée générale/application/dossier, recherche, journalisation, notifications et synchronisation.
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

L'anticipation doit être explicable et contrôlable. Une fois la session centrale propriétaire–FIFOU ouverte, FIFOU exécute de façon autonome les opérations couvertes par l'autorisation générale, sans demander une validation répétitive à chaque action. Il ne sollicite le propriétaire que lorsqu'il existe un doute réel sur l'identité, le compte cible, le sens de la demande ou lorsqu'une limite externe empêche de poursuivre. Les contraintes techniques, contractuelles et légales d'un fournisseur restent applicables ; elles ne doivent jamais être présentées comme une capacité disponible si elles ne le sont pas.

## 7. Sécurité et limites non négociables

- Les capacités sont universellement disponibles dans le catalogue, mais l'accès aux données et l'exécution sont toujours contrôlés.
- L'autorisation centrale du propriétaire déverrouille le mode autonome de FIFOU pour l'ensemble de Mon Univers et toutes les applications reliées, présentes ou futures.
- Cette autorisation centrale évite les confirmations répétitives : FIFOU choisit et enchaîne les opérations nécessaires de manière autonome dans le périmètre de la demande.
- Le mot de passe propriétaire est saisi dans une interface sécurisée de Mon Univers. Il sert à vérifier le propriétaire et à ouvrir sa session de confiance ; il n'est jamais conservé en clair, ajouté aux journaux ou transmis au modèle comme donnée réutilisable.
- La session centrale de confiance ne possède pas de date d’expiration automatique : elle reste active jusqu’à la déconnexion ou au verrouillage explicite demandé par le propriétaire. Elle est révocable côté serveur. Les jetons techniques ne sont jamais exposés au navigateur.
- Les connexions aux services tiers sont centralisées dans Mon Univers et réutilisées par toutes les applications selon les capacités réellement fournies par chaque service.
- Respect strict du cloisonnement des comptes et des données du propriétaire.
- FIFOU demande une précision uniquement en cas de doute réel, notamment lorsqu'il ne peut pas identifier avec certitude le compte ou la personne visée.
- Si un fournisseur impose une étape qu'il est techniquement impossible d'automatiser, FIFOU signale précisément cette limite, demande uniquement l'intervention indispensable et poursuit le reste du travail.
- Journalisation des actions sans secrets, vérification des résultats, révocation de la session et gestion des erreurs.
- Aucune promesse de contrôle total d'un service lorsque son API ou son fonctionnement ne le permet pas.


## Profil évolutif et mémoire des besoins du propriétaire

### Accueil et découverte initiale

Après la création du compte et la première authentification du propriétaire, FIFOU mène un échange oral de découverte. Il demande progressivement les besoins, objectifs, habitudes de travail, préférences d'interface et de communication, méthodes d'organisation et attentes d'assistance. Il ne présente pas un long formulaire obligatoire : il pose des questions courtes dans une conversation naturelle, peut reprendre plus tard et permet toujours de répondre par écrit.

FIFOU reformule ce qu'il a compris et enregistre les préférences confirmées. Il distingue les faits explicitement donnés par le propriétaire, les préférences confirmées et les simples hypothèses ; une hypothèse ne devient jamais une règle sans validation. Il peut demander une précision uniquement lorsque le sens ou le périmètre d'une préférence est ambigu.

### Trois niveaux de portée

1. **Général / Mon Univers** : règle par défaut pour toutes les applications et tous les espaces du propriétaire.
2. **Application** : préférence ou instruction qui ne concerne qu'une application donnée. Elle complète ou remplace la règle générale dans cette application.
3. **Dossier / espace / projet** : préférence ou instruction limitée à un dossier ou à un espace identifié. Elle complète ou remplace les niveaux supérieurs uniquement dans ce périmètre.

### Priorité et modification

Les règles sont résolues dans cet ordre : dossier/espace, puis application, puis général. La règle la plus précise prévaut dans son périmètre. Une modification générale se propage à toutes les applications et tous les dossiers concernés, sauf exceptions locales conservées explicitement. Une modification locale ne modifie jamais silencieusement la règle générale.

Le propriétaire peut dire ou écrire par exemple : « À partir de maintenant, préfère les réponses courtes partout », « Dans Ma Musique, classe les albums par année » ou « Pour le dossier AFCC, utilise le français formel ». FIFOU identifie le périmètre, reformule la modification, l'enregistre avec sa portée et sa date, puis l'applique aux usages futurs. Si le périmètre n'est pas clair, il pose une seule question de clarification avant d'enregistrer.

### Données et contrôle

Les préférences sont stockées dans un registre central appartenant au propriétaire, indépendant des applications. Chaque entrée porte son niveau de portée, son identifiant de contexte, sa clé, sa valeur structurée, sa provenance et son état actif. Les applications consultent le même registre via les services centraux FIFOU ; elles ne maintiennent pas des mémoires divergentes. Le propriétaire peut demander oralement ou par écrit ce que FIFOU a retenu, corriger une entrée ou demander sa suppression. Les préférences ne sont jamais transformées en autorisations d'accès ou en permissions d'action.

Le parcours initial doit être progressif : FIFOU peut commencer à aider immédiatement, enregistrer les besoins au fil de l'échange et compléter le profil au fil du temps. Il ne bloque pas l'utilisation des applications tant que l'entretien initial n'est pas terminé.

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

## Autorisation centrale propriétaire–FIFOU et autonomie opérationnelle

### Principe demandé

Le propriétaire crée une seule relation d'authentification avec FIFOU dans Mon Univers. Après cette création, le propriétaire peut ouvrir sa session de confiance en donnant son mot de passe à FIFOU par l'interface sécurisée prévue à cet effet.

Une fois la session ouverte :
- FIFOU dispose de l'autorisation centrale du propriétaire pour agir dans Mon Univers et dans toutes les applications qui y sont reliées ;
- il peut rechercher des services, identifier les comptes du propriétaire, lancer les connexions, enregistrer les comptes et leurs connexions, configurer les intégrations et utiliser les outils disponibles ;
- il peut installer, configurer et gérer les logiciels et applications lorsque le service central dispose d'un moyen technique d'exécution ;
- il décide lui-même de l'ordre des opérations et les enchaîne sans demander une confirmation à chaque étape ;
- toute nouvelle application reliée à Mon Univers hérite automatiquement de cette même fondation FIFOU et de cette session centrale, sans recréer un assistant ou une autorisation indépendante.

### Quand FIFOU pose une question

FIFOU ne sollicite le propriétaire que lorsqu'une clarification est réellement nécessaire : plusieurs comptes possibles, identité incertaine, instruction ambiguë, risque de se tromper de personne ou blocage technique externe. Il ne redemande pas une permission déjà couverte par la session centrale.

### Mot de passe et session de confiance

Le mot de passe est créé et utilisé dans l'interface sécurisée de Mon Univers, jamais dans une conversation publique ou un dépôt de code. Il sert à vérifier le propriétaire et à ouvrir la session centrale ; il n'est jamais conservé en clair ni transmis au modèle.

Le parcours utilise le dérivé PBKDF2-SHA-256 calculé dans le navigateur, avec sel aléatoire et 310 000 itérations. Une phrase secrète d'au moins 12 caractères est exigée lors d'une nouvelle création ou modification. Le mot de passe lui-même n'est pas transmis au modèle IA.

La session est enregistrée côté serveur dans `ai_trust_sessions`, avec `expires_at = NULL` pour indiquer une durée illimitée. Elle ne s’arrête pas automatiquement : le propriétaire la ferme en demandant la déconnexion ou le verrouillage. Le serveur expose désormais deux opérations centrales authentifiées :
- `status` : permet à chaque application de vérifier si le propriétaire possède une session de confiance active ;
- `lock` : révoque toutes les sessions actives du propriétaire, même si l'autorisation IA générale a ensuite été retirée.

Une session centrale déverrouille FIFOU dans toutes les applications reliées, sans dépendre de `sessionStorage` partagé entre sous-domaines. Elle n’a pas de durée prédéfinie : seule la déconnexion ou le verrouillage explicite du propriétaire la révoque. Le moteur `ai-chat` vérifie la présence d'une session active côté serveur ; aucun jeton de confiance n'est remis au navigateur ni requis par les applications. Le jeton aléatoire technique reste exclusivement côté serveur, sous forme de condensat.

Lors de la toute première création du mot de passe après consentement, le réglage global `confirm_actions` est placé sur `false` : FIFOU peut exécuter les demandes explicites sans validations répétitives. Le propriétaire peut réactiver les confirmations dans les réglages centraux. Les limites techniques, les exigences officielles des fournisseurs et les cas d'identité incertaine restent à gérer.

Le mécanisme actuel doit encore faire l'objet d'un audit de sécurité indépendant et de tests de bout en bout avant activation en production. En particulier, il reste à ajouter une limitation des tentatives de vérification et à vérifier le comportement multi-appareils et les renouvellements de session.

### Connexions aux services externes

Mon Univers centralise les connecteurs et conserve les jetons ou secrets de connexion dans son coffre-fort sécurisé. FIFOU tente les opérations via les interfaces et moyens techniques réellement disponibles. Si Facebook, Instagram, Freebox ou un autre fournisseur impose une vérification ou une étape qui ne peut pas être automatisée, FIFOU demande uniquement cette intervention ou signale l'impossibilité. Il ne prétend jamais avoir connecté un compte lorsque le fournisseur a refusé ou que l'opération n'a pas abouti.

### Installation et gestion des logiciels

L'ordinateur central de Mon Univers coordonne les demandes d'installation, de configuration, de mise à jour et de désinstallation. FIFOU identifie le logiciel, sa source et sa compatibilité, déclenche le mécanisme d'installation disponible dans l'environnement central, vérifie le résultat et informe le propriétaire. Si aucun mécanisme technique ne permet une installation, FIFOU l'indique clairement et poursuit les autres tâches. Le présent cahier des charges ne crée pas de parcours d'autorisation distinct pour chaque système d'exploitation.

### Statut réel

Le parcours de confiance central est maintenant préparé sur la branche prototype : `ai-trust` possède les actions `status` et `lock`, `ai-chat` vérifie la session centrale côté serveur, le panneau FIFOU vérifie l'état de cette session à l'ouverture et le coffre-fort active le mode autonome lors de la première création du secret. Le verrouillage depuis le coffre révoque la session dans tout Mon Univers. Ces modifications ne sont pas encore déployées : aucune fonction Edge ni interface de production n'a été activée et aucun mot de passe n'a été créé par cette modification. Le parcours doit être testé et audité, notamment pour la limitation des tentatives, les sessions multi-appareils et la déconnexion centralisée. La saisie vocale sécurisée du mot de passe reste à intégrer avec un moteur local vérifié ; la reconnaissance vocale standard du navigateur ne doit pas être utilisée pour ce secret.


## Accueil universel et conversation orale prioritaire

FIFOU doit être visible dès l’arrivée sur chaque application, y compris avant toute inscription ou connexion. L’accueil commence par une intervention de FIFOU : « Bonjour, je suis FIFOU. Souhaitez-vous créer un compte ou vous connecter ? » La réponse attendue est orale par défaut. L’utilisateur peut toutefois activer le mode écrit à tout moment s’il le préfère.

Le panneau d’accueil doit être présenté dès l’ouverture de l’application, avec les deux parcours de secours « Créer mon compte » et « Me connecter ». Lorsque le navigateur autorise la lecture vocale, FIFOU prononce l’accueil. L’écoute du microphone peut nécessiter une action initiale de l’utilisateur et l’autorisation du navigateur ; si elle n’est pas disponible, les boutons et l’écriture restent accessibles.

Le mot de passe propriétaire est prononcé dans un champ vocal sécurisé distinct de la conversation. La reconnaissance vocale du mot de passe devra fonctionner entièrement sur l’appareil, sans transmettre l’audio ni le texte à un fournisseur vocal externe. Le secret sera saisi dans un champ de type mot de passe masqué, puis utilisé localement pour calculer la preuve cryptographique ; il ne sera jamais ajouté à l’historique, aux messages, aux journaux ni au contexte du modèle. L’API vocale standard du navigateur ne garantit pas ce traitement local : elle est donc exclue pour le mot de passe tant qu’un moteur vocal local vérifié n’est pas intégré. Le mode écrit reste disponible dans le champ masqué en attendant. FIFOU et le propriétaire sont les seuls à devoir connaître le secret en clair. Il ne faut jamais demander à l’utilisateur de le dicter dans le chat ordinaire.

L’accueil pré-authentification ne donne aucun accès aux données privées. FIFOU accompagne seulement la création du compte ou la connexion jusqu’à ce que l’identité du propriétaire soit établie.

## 12. Règle de conservation

Aucune donnée, application, connexion, table, fonction ou stockage existant ne doit être supprimé ou migré pendant les phases d'audit et de conception. Toute migration ultérieure doit être non destructive, vérifiée et autorisée selon les règles générales de Mon Univers.


## Mémoire propriétaire opérationnelle — implémentation prototype

La migration `20261206173000_fifou_owner_profile_preferences.sql` prépare deux registres centraux appartenant au propriétaire :
- `fifou_owner_profiles` : état de la découverte initiale (non commencée, en cours, terminée) et résumé confirmé du profil ;
- `fifou_owner_preferences` : préférences et besoins avec portée `global`, `application` ou `folder`, identifiant de contexte, valeur, provenance et date de mise à jour.

Les deux tables ont RLS activée et des politiques limitées à `auth.uid() = owner_id`. La mémoire ne confère jamais de droits supplémentaires. L'orchestrateur charge les préférences générales et celles applicables à l'application ou au dossier courant. Les priorités sont dossier > application > général. Les outils centraux `remember_preference` et `complete_owner_discovery` permettent à FIFOU d'enregistrer les besoins confirmés et de clôturer le premier entretien. Le premier échange est progressif et n'est pas un questionnaire bloquant ; les changements ultérieurs sont enregistrés dans leur portée exacte.

La même migration rend `ai_trust_sessions.expires_at` nullable afin de matérialiser la règle « pas d'expiration automatique ». Les vérifications serveur acceptent les sessions sans date d'expiration et ignorent les anciennes sessions expirées. Le propriétaire seul ferme la session par déconnexion ou verrouillage central.

### Transmission du secret propriétaire

Lors de la création puis de chaque connexion, le champ vocal sécurisé transmet à l'authentification centrale FIFOU une preuve cryptographique calculée localement à partir du secret et d'un sel. Le mot de passe en clair n'est ni envoyé au modèle d'IA, ni ajouté à l'historique ou aux journaux. FIFOU valide la preuve et ouvre la session centrale. La reconnaissance vocale du secret doit rester locale à l'appareil ; la reconnaissance vocale standard du navigateur n'est pas utilisée pour le mot de passe.

Ces changements sont préparés sur la branche prototype. La migration n'est pas appliquée à la base et les fonctions ne sont pas déployées ; les tests de bout en bout restent à faire.
