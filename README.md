# Mon Univers — centre numérique central

> **RÈGLE PRIORITAIRE : lire `REGLE-GENERALE-MON-UNIVERS.md` avant toute intervention.**

Mon Univers est le centre unique de l'écosystème numérique. Il centralise l'identité, les connexions, les autorisations, les intégrations, les données, les fichiers, les paramètres, la gestion et les sauvegardes des applications et services existants ou futurs.

## Principe universel

Toutes les applications et tous les services (Facebook, WhatsApp, Instagram, Google Drive, YouTube, messageries, outils professionnels et nouveaux services) doivent passer par le même système central de connexion et de gestion de Mon Univers. Chaque fournisseur utilise ses mécanismes officiels d'authentification/API et ses autorisations réelles. Les limites des API doivent être affichées honnêtement ; aucune intégration ne doit être simulée. Les mots de passe externes ne sont jamais collectés ni stockés en clair ; les jetons sont protégés côté serveur.

Les applications conservent chacune leur nom, leur interface, leur rôle et leur espace logique cloisonné. Elles et Mon Univers travaillent sur les mêmes données centrales autorisées : les changements autorisés doivent être reflétés dans les deux interfaces, sans stockage métier parallèle ni copie autonome.

## Applications et espaces logiques

| Application | Espace logique |
|---|---|
| Mon Nuage | `mon-nuage` |
| Ma Gestion Web | `ma-gestion-web` |
| Ma Musique | `ma-musique` |
| Espace Créatif | `espace-creatif` |
| Agenda Mon Univers | `mon-univers-agenda` |
| NAVE Messagerie | `nave-messagerie` |
| NAVE Navigation | `nave-navigateur` |

La liste est extensible : toute nouvelle application doit être inscrite et autorisée par les mécanismes centraux avant utilisation.

## Infrastructure Supabase centrale

- Projet : `lsvfgknxxbhpsgptfxwt`, région Paris `eu-west-3`.
- Stockage de fichiers central : bucket privé `mon-univers`, chemins cloisonnés par utilisateur et application.
- `public.managed_apps` et `public.app_access` : registre des applications et autorisations.
- `public.app_records` et `public.app_preferences` : données structurées et paramètres centralisés.
- `public.service_connections` : registre des connexions aux services externes ; son existence ne signifie pas que chaque fournisseur est déjà intégré.
- Edge Function `app-storage` : service central de stockage utilisant le bucket `mon-univers`.
- `storage-sync-manifest` : inventaire/coordination de synchronisation ; ne pas le confondre avec une synchronisation bidirectionnelle complète déjà validée.

L'ancien bucket `mon-univers-private` peut encore exister pendant la transition. **Ne pas le supprimer** avant inventaire, bascule complète, tests concluants et autorisation explicite. Ne créer aucun nouveau bucket applicatif ou fournisseur.

## Règles opérationnelles

1. Lire `REGLE-GENERALE-MON-UNIVERS.md` et les documents d'architecture de l'application concernée avant toute modification.
2. Inspecter et réutiliser les services centraux existants avant de créer une nouvelle table, fonction ou intégration.
3. Ne pas créer de projet Supabase, stockage, authentification ou système de connexion parallèle pour une application.
4. Cloisonner chaque donnée par utilisateur, application et service ; appliquer les contrôles d'accès et RLS.
5. Conserver les secrets et jetons côté serveur ; utiliser OAuth/API officiels et le moindre privilège.
6. Préserver les interfaces et l'identité propres à chaque application.
7. Ne jamais supprimer ou migrer des données sans inventaire, validation et autorisation explicite.
8. Ne déclarer une connexion, un transfert, une synchronisation ou un déploiement terminé qu'après vérification réelle.

## État réel — ne pas confondre cible et réalisation

Le service central `app-storage` a été basculé vers le bucket `mon-univers` et déployé. Les dépôts des applications principales portent la règle de centralisation. Cela ne prouve pas que toutes les interfaces sont raccordées, que la synchronisation bidirectionnelle fonctionne partout, ni que Facebook, WhatsApp, Google Drive ou YouTube sont déjà intégrés. Chaque flux et chaque fournisseur doivent être audités et testés individuellement.

## Publication

GitHub comme source de référence et Cloudflare pour les déploiements. **Aucun Vercel ni Netlify.**


## Connecteurs de services

Voir [`docs/CONNECTEURS-SERVICES.md`](docs/CONNECTEURS-SERVICES.md) pour l'état réel des intégrations externes, leurs limites et les tests à effectuer.
