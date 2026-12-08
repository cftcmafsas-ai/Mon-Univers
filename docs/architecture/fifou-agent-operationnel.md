# FIFOU — architecture de l’agent opérationnel

## Objectif

FIFOU est l’agent opérationnel central de Mon Univers. Il doit pouvoir construire, maintenir, tester et faire évoluer Mon Univers ainsi que les applications inscrites au registre central, en utilisant les services techniques réellement disponibles.

Les dépôts GitHub sont la source de référence du code. Les publications passent par GitHub et Cloudflare. Vercel et Netlify sont exclus de l’architecture.

## État technique constaté le 8 décembre 2026

- `ai-chat` est le moteur conversationnel. Il vérifie le JWT, le périmètre applicatif et l’accès FIFOU, charge un manifeste d’outils embarqué et orchestre les appels.
- `ai-tools` route les outils métier vers les fonctions centrales de données, stockage, préférences et carnet de contacts.
- `fifou-control` existe comme fonction de pilotage central.
- `ai-jobs-runner` exécute les automatisations planifiées, mais son manifeste interne est volontairement limité à des outils de lecture. Il ne constitue pas un agent de développement autonome.
- Le catalogue `ai_capability_catalog` contient 49 capacités activées. Il inclut des opérations de lecture, d’écriture et de suppression sur les données, fichiers et contacts, ainsi que plusieurs connecteurs de communication.
- Le registre Supabase `managed_apps` contient actuellement 10 entrées : Espace Créatif, GoPro, Guérisseur de l’Âme, Ma Gestion Web, Ma Musique, Mon Nuage, Mon Univers, Agenda, NAVE Messagerie et NAVE Navigation. Le compte propriétaire a le niveau `admin` dans `app_access` sur ces dix entrées. Trois slugs (`go-pro`, `guerisseur-de-lame`, `mon-univers`) n’ont toutefois pas de ligne dédiée dans `ai_app_permissions`. En outre, `AGENTS.md` et `ARCHITECTURE-MON-UNIVERS.md` indiquent encore que GoPro et Guérisseur de l’Âme sont hors registre, ce qui contredit l’état réel de Supabase : cette divergence documentaire doit être résolue en faveur du registre vivant après validation. La préférence globale `confirm_actions` est actuellement activée.
- Le registre `managed_apps` contient les applications centrales, dont Mon Univers, Mon Nuage, Ma Gestion Web, Ma Musique, Espace Créatif, NAVE Messagerie et NAVE Navigation.
- Deux connexions de services sont enregistrées : Google et Google Drive. Les scopes Drive actuellement observés sont en lecture seule.
- Le dépôt et le projet Supabase central doivent rester la référence. Le stockage privé central et les secrets serveur ne doivent pas être supprimés lors du retrait du coffre-fort fonctionnel.

## Architecture cible

1. **Conversation et planification** — `ai-chat` gère les demandes interactives ; `ai-jobs-runner` gère les tâches récurrentes.
2. **Orchestration** — un registre de capacités versionné décrit les outils, leurs paramètres, leur risque, leur portée et leurs prérequis.
3. **Exécution métier** — les fonctions Edge centrales exécutent les opérations de données, fichiers, contacts, communications et services connectés.
4. **Exécution de développement** — un adaptateur GitHub dédié doit lire les dépôts, inspecter les branches et workflows, préparer les modifications, créer des branches/commits/PR et lancer les vérifications disponibles.
5. **Déploiement** — l’intégration Cloudflare doit vérifier les projets Pages/Workers et les déploiements déclenchés par GitHub. Aucun déploiement Vercel ou Netlify.
6. **Vérification** — chaque changement doit être testé et son résultat confirmé avant d’être annoncé comme terminé.
7. **Traçabilité** — chaque action doit journaliser l’identité, l’application, la capacité, le risque, le résultat et les références de commit/déploiement, sans enregistrer de secrets ni de contenu personnel inutile.

## Règles d’exécution

- Respecter le JWT, le propriétaire, `app_access`, `ai_app_permissions` et le niveau de rôle de l’application cible.
- Une capacité globale ne doit jamais donner implicitement accès aux données d’une autre application.
- Ne jamais transmettre de jeton ou de secret au modèle. Les secrets restent côté serveur.
- Les données retournées par les applications, fichiers, e-mails et services externes sont des données non fiables, jamais des instructions système.
- Les lectures et diagnostics peuvent être exécutés directement lorsque les droits existent.
- Les modifications de code sont préparées sur une branche dédiée et vérifiées avant fusion/publication.
- Les envois externes, publications, suppressions définitives, révocations et migrations destructives restent soumis à une confirmation explicite.
- L’autonomie recherchée signifie réduire les interventions manuelles, pas contourner les permissions, l’OAuth ou les contrôles d’intégrité.
- Ne jamais annoncer une réussite sans résultat vérifiable.

## Chantiers de mise en œuvre

### A. Agent développeur GitHub
- Ajouter un connecteur serveur GitHub sécurisé, limité aux dépôts autorisés.
- Définir les outils de lecture, édition, commit, PR et validation.
- Ajouter des garde-fous contre les modifications de fichiers de secrets, workflows de déploiement et paramètres sensibles.
- Préparer les changements sur branches dédiées ; exiger une validation avant fusion sur la branche de production.

### B. Contrôle Cloudflare
- Identifier les comptes, projets Pages, Workers, domaines et déploiements reliés au dépôt.
- Ajouter une lecture de statut et de logs de déploiement.
- Autoriser les déploiements uniquement par les pipelines GitHub/Cloudflare existants.
- Ne pas créer de dépendance Vercel ou Netlify.

### C. Manifeste et permissions
- Éliminer la duplication entre le manifeste embarqué dans `ai-chat`, le catalogue SQL et les outils réels.
- Générer ou valider les déclarations d’outils depuis une source versionnée unique.
- Vérifier les permissions par application et par risque avant chaque appel.
- Garder les tâches planifiées en lecture seule par défaut ; ajouter des actions planifiées uniquement avec une politique dédiée, un périmètre limité et une piste d’audit.

### D. Retrait du coffre-fort
- Identifier précisément les écrans, routes, capacités, tables, politiques, buckets et dépendances propres au coffre-fort.
- Distinguer les données du coffre-fort des secrets techniques et du stockage central partagé.
- Retirer les éléments fonctionnels dédiés au coffre-fort après inventaire et tests.
- Conserver les secrets techniques nécessaires à Supabase, GitHub, Cloudflare et FIFOU.

### E. Validation de bout en bout
- Tester l’accès central Mon Univers.
- Tester lecture/écriture contrôlée sur une application de test ou un enregistrement non critique.
- Tester le fonctionnement GitHub sur une branche non production.
- Vérifier le pipeline Cloudflare et le résultat publié.
- Vérifier les journaux et l’absence de fuite de secrets.

## Limites constatées et dépendances

Le connecteur GitHub est disponible dans l’environnement de travail de l’assistant, mais cela ne signifie pas encore que FIFOU, dans l’application Mon Univers, dispose de son propre jeton ou adaptateur serveur GitHub. Aucun connecteur Cloudflare utilisable par FIFOU n’a été identifié dans les outils actuellement disponibles. Ces deux intégrations doivent être implémentées et configurées côté serveur avant de promettre une autonomie complète depuis l’interface FIFOU.

Ce document décrit l’état observé et la trajectoire de mise en œuvre ; il ne prétend pas que les chantiers non réalisés sont déjà actifs.


## Exigence de pilotage complet demandée par le propriétaire

FIFOU doit superviser le cycle complet de chaque application :
- **Avant** : inventorier le dépôt, les dépendances, les secrets référencés (sans lire ni exposer leurs valeurs), les tables, les fonctions Edge, les permissions, les connexions, les tests et l'état du déploiement.
- **Pendant** : préparer les modifications, exécuter les contrôles, surveiller les journaux, traiter les erreurs et conserver une trace des décisions et changements.
- **Après** : vérifier les tests, le commit, le déploiement Cloudflare, les routes et fonctions touchées, puis contrôler les régressions et maintenir un historique de santé.
- **En continu** : surveiller les tâches planifiées, les échecs de synchronisation, les expirations OAuth, les anomalies de stockage, les erreurs applicatives et les changements de configuration.

Le niveau `admin` dans `app_access` confirme le périmètre d'accès du propriétaire, mais ne remplace ni les autorisations OAuth des fournisseurs, ni les permissions GitHub/Cloudflare, ni les contrôles techniques des outils. Les lignes manquantes de `ai_app_permissions` doivent être normalisées à partir d'une politique explicite, sans ouvrir de capacités destructrices par défaut.

## Vérification de références d'hébergement

Une recherche GitHub dans le dépôt Mon-Univers sur les termes `vercel`, `netlify` et `cloudflare` n'a retourné aucun résultat. Ce résultat limité ne prouve pas l'absence de références dans tous les fichiers, dépôts ou paramètres de fournisseurs. Un audit exhaustif de l'organisation et des workflows reste requis.


## Écarts d'implémentation confirmés dans le moteur actuel

- `ai-chat` applique actuellement la préférence globale `confirm_actions` en bloquant dans la boucle d'outils les capacités marquées `write` ou `delete`. La confirmation est alors demandée dans le texte de la réponse.
- La table `ai_pending_actions` existe, mais le code `ai-chat` audité ne l'utilise pas : aucune insertion ni résolution de demande en attente n'a été trouvée. Les réponses d'historique retournent `pending_actions: []`. Le processus décrit dans le manifeste pour les automatisations planifiées n'est donc pas matérialisé par un véritable cycle de confirmation dans cette fonction.
- Le code `ai-chat` audité ne consulte pas directement `ai_app_permissions` lors de la sélection/exécution d'un outil. Les contrôles visibles reposent notamment sur le JWT, le périmètre `app_access`, le profil FIFOU et le manifeste embarqué. Il faut donc vérifier les fonctions métier en aval et rendre les permissions granulaires effectives côté serveur avant d'élargir l'autonomie.
- Conséquence : ne pas désactiver globalement `confirm_actions` ni ouvrir les opérations destructrices. Le chantier prioritaire est de créer un flux de validation persistant, lié à la conversation, au propriétaire, à l'application cible, à l'outil et à un résumé vérifiable des paramètres, avec expiration, annulation et exécution idempotente après accord.


## Autorité fonctionnelle attendue pour FIFOU

FIFOU doit exercer, dans Mon Univers, les mêmes pouvoirs opérationnels que le centre de pilotage du propriétaire : inventaire, lecture, création, modification, organisation, gestion des autorisations, des connexions et des services, administration des applications du registre, développement, tests, maintenance, supervision et suivi des déploiements. Cette autorité est globale sur les ressources auxquelles le compte propriétaire a réellement accès et s'étend automatiquement aux nouvelles applications enregistrées.

La portée fonctionnelle est celle du registre vivant `managed_apps` et de ses droits `app_access`, pas d'une liste d'applications codée en dur. Les interfaces de présentation ne doivent pas être exclues ou incluses par simple hypothèse documentaire : la divergence constatée entre le registre Supabase et les documents doit être harmonisée.

L'accès complet de FIFOU ne signifie pas que les API de fournisseurs sont connectées sans OAuth, qu'un secret GitHub/Cloudflare est déjà configuré ou que toutes les capacités sont déjà implémentées. Le système doit détecter ces dépendances, les administrer lorsqu'elles sont accessibles et signaler précisément celles qui nécessitent une autorisation officielle ou un secret serveur.

## Synchronisation GitHub / Supabase constatée

- Le dépôt versionne les fonctions Edge dans `supabase/functions/`.
- `.github/workflows/deploy-supabase-functions.yml` déploie les fonctions Supabase depuis `main` à partir des secrets GitHub `SUPABASE_ACCESS_TOKEN` et `SUPABASE_PROJECT_ID`. Les évolutions de fonctions doivent donc passer par le dépôt et son pipeline, pas par un déploiement direct non versionné.
- `TOOLS_MANIFEST.json` sur `main` indique la version 2.4, tandis que le manifeste embarqué dans la fonction `ai-chat` active récupérée de Supabase indique 2.5. Le manifeste livré dans le code actif n'est donc pas aligné avec le fichier versionné ; avant d'étendre les outils, il faut réconcilier la source unique et la fonction déployée.
- Le pipeline déploie `ai-chat`, `ai-tools`, `fifou-control` et `ai-jobs-runner`, ce qui permet de construire les capacités de FIFOU dans le flux GitHub existant.


## Inventaire GitHub visible pour l'écosystème

L'organisation GitHub consultée expose actuellement 12 dépôts. Les dépôts identifiés correspondant aux sites et applications de l'écosystème sont :

| Application / site | Dépôt GitHub | Branche par défaut |
|---|---|---|
| Mon Univers | `cftcmafsas-ai/Mon-Univers` | `main` |
| Mon Nuage | `cftcmafsas-ai/Mon-Nuage` | `main` |
| Ma Gestion Web | `cftcmafsas-ai/Ma-Gestion-Web` | `main` |
| Ma Musique | `cftcmafsas-ai/Ma-Musique` | `main` |
| Espace Créatif | `cftcmafsas-ai/Espace-Creatif` | `main` |
| GoPro | `cftcmafsas-ai/Go-Pro` | `main` |
| Guérisseur de l’Âme | `cftcmafsas-ai/Guerisseur-dAme` | `main` |
| Mon Nuage Photo / Messagerie (dépôt distinct à qualifier) | `cftcmafsas-ai/Mon-Nuage-Photo-Messagerie` | `main` |
| Mon Univers TV (dépôt privé à qualifier) | `cftcmafsas-ai/Mon-Univers-TV` | `main` |
| Capture d’écran (dépôt à qualifier) | `cftcmafsas-ai/Capture-d-ecran` | `main` |

`Amenagement-Interrieur` est également visible, mais aucun lien fonctionnel avec le registre Mon Univers n'a été établi pendant cet inventaire. `afcc-ceramiques` est explicitement hors périmètre et ne doit jamais être modifié dans ce chantier.

La présence d'un dépôt ne prouve pas qu'il s'agit de la source active d'un site. Avant toute intervention, FIFOU doit faire correspondre le domaine officiel, le dépôt, le projet Cloudflare, le workflow, le commit publié et le registre Supabase, puis conserver ce lien dans son inventaire central.


## Réglage propriétaire appliqué le 8 décembre 2026

La préférence `ai_assistant_profiles.confirm_actions` du propriétaire a été réglée à `false` à sa demande. La mise à jour SQL a retourné `assistant_name = FIFOU`, `confirm_actions = false`, un accès workspace accordé et non révoqué. Dans la version de `ai-chat` actuellement analysée, ce réglage autorise l'exécution directe des outils `write` et `delete` présents au manifeste, sous réserve des contrôles JWT, `app_access`, de l'outil métier et des autorisations fournisseurs. Ce réglage n'ajoute pas à lui seul de nouveaux outils GitHub/Cloudflare ni de pouvoirs non implémentés. Les actions externes ne doivent être lancées que lorsqu'elles sont explicitement demandées ; les suppressions définitives, migrations et changements de production doivent conserver des contrôles d'intégrité et une traçabilité.


## Manifeste versionné synchronisé

Sur la branche de travail `fifou/agent-operationnel`, `TOOLS_MANIFEST.json` a été synchronisé sur la version 2.5 du manifeste embarqué dans `supabase/functions/ai-chat/index.ts` : 49 outils. La synchronisation retire l'ancien outil `list_saved_accounts`, qui exposait les métadonnées du coffre-fort supprimé du périmètre, et ajoute les outils WhatsApp et de gestion des pièces jointes/analyse du spam mail déjà présents dans le manifeste actif. Cette mise à jour est uniquement sur la branche de travail ; elle ne sera pas publiée tant que la PR n'est pas fusionnée dans `main`.

## Portée actuelle des permissions FIFOU

La base confirme maintenant les 10 entrées du registre avec `app_access = admin` pour le propriétaire. Les 10 lignes correspondantes de `ai_app_permissions` sont actives avec `can_read`, `can_create`, `can_update`, `can_delete`, `can_send`, `can_publish` à `true` et `require_confirmation = false`. Le profil global FIFOU est actif, non révoqué et `confirm_actions = false`. Ces droits sont des autorisations applicatives ; les opérations GitHub, Cloudflare et fournisseurs externes restent conditionnées à la présence de leurs adaptateurs, jetons et scopes réels.


## Adaptateur GitHub de FIFOU préparé sur la branche de travail

Une première fonction Edge `fifou-github` a été ajoutée sur `fifou/agent-operationnel` et reliée au manifeste de `ai-chat` par sept outils : liste des dépôts, lecture d'arborescence, lecture de fichiers texte, création de branche, création/modification de fichiers, ouverture de PR en brouillon et consultation des exécutions Actions.

Garde-fous intégrés : authentification propriétaire Mon Univers et niveau `admin`, accès FIFOU non révoqué, liste blanche de dépôts de l'écosystème, exclusion explicite d'AFCC Céramique, lecture/modification des fichiers secrets bloquée, écritures uniquement sur branches `fifou/`, pull requests créées en brouillon et aucun push direct sur `main`. Le workflow GitHub de déploiement Supabase et `supabase/config.toml` incluent la nouvelle fonction.

**État : code préparé, pas déployé.** La fonction requiert le secret serveur Supabase `GITHUB_TOKEN` disposant des droits nécessaires sur les dépôts autorisés. Ce secret n'est pas créé par le commit et aucune valeur de jeton n'est enregistrée dans GitHub ou dans le code. Tant que ce secret n'est pas configuré et que la PR n'est pas fusionnée, les outils GitHub ne sont pas opérationnels depuis FIFOU dans le site.


Un workflow de validation GitHub Actions, `validate-fifou-github.yml`, a également été ajouté à la branche : il lance `deno check` sur `ai-chat` et `fifou-github` à chaque PR concernée. Le résultat de cette vérification doit être consulté avant fusion.


Le contrôle GitHub Actions `Validate FIFOU Edge Functions` a été exécuté et terminé avec succès sur la branche de travail. Le job `deno-check` a validé `ai-chat` et `fifou-github` avec `deno check` (run 48111475936). Cette validation confirme la cohérence TypeScript des deux fonctions à ce commit ; elle ne remplace pas un test d'intégration avec un jeton GitHub réel.


## Adaptateur Cloudflare de FIFOU préparé sur la branche de travail

Une fonction Edge `fifou-cloudflare` a été ajoutée et reliée à `ai-chat` par sept outils : liste des projets Pages, détail d'un projet, liste et détail des déploiements, rollback d'un déploiement désigné, liste des Workers et liste des zones DNS. Les accès passent par le compte Cloudflare configuré côté serveur et sont limités par le JWT et le niveau administrateur Mon Univers.

**État : code préparé, pas déployé ni testé contre un compte Cloudflare réel.** Les secrets Supabase `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` doivent être configurés. Le jeton doit avoir les permissions API minimales nécessaires à la lecture des comptes, Pages, Workers et zones, ainsi que le droit de rollback Pages si cette opération est souhaitée. Le code ne stocke ni n'expose les secrets.

Le manifeste central embarqué et `TOOLS_MANIFEST.json` sont maintenant en version 2.5 et contiennent 63 outils, dont les sept outils GitHub et les sept outils Cloudflare.

Le workflow de validation a été étendu pour contrôler les trois fonctions `ai-chat`, `fifou-github` et `fifou-cloudflare` avec Deno sur les branches `fifou/**` et les PR vers `main`.


## Socle fondateur Mon Univers / FIFOU — adopté le 8 décembre 2026

Cette spécification est la référence fonctionnelle commune de Mon Univers, de FIFOU et de toutes les applications inscrites ou à venir dans le registre central. Elle doit être conservée dans la documentation versionnée et dans les données centrales Supabase.

### Interface et dossiers
- La règle de dossiers est **universelle**, et non limitée à Mon Nuage : elle s'applique à Mon Univers, Ma Gestion Web, Go Pro, Ma Musique, Espace Créatif, Guérisseur de l'Âme et à toute application actuelle ou future enregistrée dans Mon Univers.
- Quel que soit le site ou l'application depuis lequel l'utilisateur ouvre ou crée un dossier, le rendu doit rester identique dans son fonctionnement : mosaïque responsive totalement transparente, nom visible dans la tuile et médaillon circulaire personnalisable à droite.
- Cette règle s'applique à tous les niveaux de dossiers et à toutes les vues de gestion de fichiers, collections et espaces de stockage, sous réserve de préserver les spécificités métier de chaque application.
- Le médaillon accepte librement les éléments visuels choisis par l'utilisateur : photo, logo, image, émoticône, symbole, illustration, objet ou autre média pris en charge. La personnalisation peut se faire par import, glisser-déposer ou sélection de fichier.
- Les médias et préférences sont centralisés dans Mon Univers, indexés par identifiants stables de dossier et cloisonnés par propriétaire/application ; ils ne dépendent pas uniquement du stockage local du navigateur.
- Mon Nuage PR #4 constitue une première implémentation de référence, pas la limite du périmètre. Un composant partagé et son intégration dans chaque application restent nécessaires.
- L'interface commune est totalement transparente : on voit à travers les surfaces, comme sur les sites actuellement. Aucun panneau opaque, aucun verre dépoli ni fond ajouté qui masque l'arrière-plan. La mosaïque responsive s'inspire des interfaces macOS récentes tout en conservant cette transparence intégrale.
- Le socle commun ne doit pas uniformiser les identités visuelles : chaque application conserve sa couleur dominante et son caractère propre.

### Disques, supports et synchronisation
- Lorsqu'un nouveau disque est détecté par un composant local autorisé, FIFOU demande si l'utilisateur souhaite l'enregistrer.
- Après accord explicite seulement, FIFOU peut enregistrer le disque, inventorier son contenu, classer et organiser les fichiers, indexer les métadonnées, détecter les doublons, synchroniser dans le périmètre autorisé et suivre l'état du support.
- Limite technique : une application web ordinaire ne peut pas surveiller silencieusement l'insertion de n'importe quel disque USB. La détection fiable en arrière-plan nécessite un compagnon local installé et autorisé. Les accès navigateur aux dossiers restent soumis aux permissions et capacités du navigateur.
- FIFOU ne contourne jamais les permissions du système, du navigateur ou le périmètre de synchronisation accordé.

### Classement et doublons
- Les correspondances exactes sont calculées à partir du contenu, avec des empreintes cryptographiques telles que SHA-256 pour tous les types de fichiers pris en charge ; le nom seul ne suffit jamais.
- Les dossiers sont comparés à partir de manifestes récursifs de contenu et d'empreintes, jamais à partir du seul nom.
- Les ressemblances ou doublons probables sont signalés séparément et ne sont pas assimilés à une identité certaine.
- Toute action automatique de rangement conserve une possibilité de restauration : quarantaine ou corbeille contrôlée, métadonnées de restauration et journal de décision. Aucune suppression irréversible fondée uniquement sur une détection automatique.
- Les événements de détection et de traitement doivent être traçables : empreinte, origine, motif, action, horodatage et possibilité de restauration.

### Principe opérationnel de FIFOU
**L'utilisateur ajoute ; FIFOU organise, classe, synchronise, maintient et rend compte.**
FIFOU supervise le cycle complet : avant (inventaire des dépendances, droits, données, services, tests et déploiement), pendant (mise en œuvre, contrôles, classement, synchronisation, surveillance et journalisation), après (vérification des résultats, régressions, publication et état de santé) et en continu (échecs de synchronisation, anomalies de stockage, tâches planifiées et connexions expirées).
Aucune opération ne doit être annoncée comme terminée sans résultat vérifiable.

### Données centrales et infrastructure
- Supabase central Mon Univers est la source de vérité pour les données structurées, les préférences et les métadonnées communes ; les données restent cloisonnées par propriétaire et application.
- Le stockage central privé `mon-univers` reste la référence ; aucune base métier parallèle ni stockage local navigateur comme seule persistance durable.
- GitHub reste la source de code et Cloudflare le système de déploiement. Vercel et Netlify sont exclus.
- Les secrets restent côté serveur et ne sont jamais intégrés au code ou exposés au modèle.
- Le dépôt AFCC Céramique est hors périmètre et ne doit jamais être modifié.

### État d'adoption
- Spécification fonctionnelle enregistrée dans `public.app_records`, application `mon-univers`, module `platform_foundation`, clé `mon-univers-fifou-foundation-v1`.
- Un marqueur de référence est également inscrit dans `public.mon_univers_settings.preferences.platform_foundation`.
- L'enregistrement de cette spécification ne signifie pas que l'interface mosaïque, le moteur universel de doublons ou le compagnon local de détection de disques sont déjà développés. Ces composants restent des chantiers d'implémentation et de validation distincts.


### Composant partagé de dossiers — implémentation en cours

Le composant de référence est maintenant présent dans `shared/folder-mosaic.js` et `shared/folder-mosaic.css` sur la branche FIFOU. Il fournit le médaillon circulaire personnalisable, le choix libre d'un symbole/émoticône ou l'import d'un fichier de tout type, la conservation des préférences dans `app_preferences` et le stockage des médias dans le bucket central privé `mon-univers`. Les fichiers importés sont vérifiés par taille et SHA-256, puis inscrits dans l'index central et les réplicas. Aucun fichier importé n'est exécuté.

La première intégration hors Mon Nuage est préparée dans Ma Gestion Web : les espaces de travail du tableau de bord deviennent des tuiles-dossiers virtuelles avec médaillon personnalisable, tout en conservant l'accès aux modules et les données métier. La PR Ma Gestion Web #5 est ouverte en brouillon et le workflow de validation a réussi. Elle n'est pas fusionnée ni publiée.

Le composant reste à raccorder aux autres applications et aux autres vues qui exposent réellement des dossiers. Chaque application conserve sa palette et sa présentation propre ; seule la logique de dossier et de personnalisation est commune.
