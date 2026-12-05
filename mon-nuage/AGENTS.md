# Règle de travail obligatoire

Avant toute modification, lire intégralement `ARCHITECTURE-CENTRALE.md`. Cette application est une interface de consultation et de travail ; Mon Univers est l'unique infrastructure de données, de fichiers, de programmes métier, d'authentification et de sauvegarde. Ne créer aucune persistance indépendante. Respecter exclusivement l'espace applicatif dédié et vérifier les flux réels avant toute annonce de raccordement terminé.

Publication GitHub + Cloudflare uniquement. Pas de Vercel ni Netlify.


## RÈGLE OBLIGATOIRE AVANT TOUTE INTERVENTION

Avant toute lecture technique approfondie, modification, correction, ajout ou déploiement, lire intégralement `REGLE-GENERALE-MON-UNIVERS.md`. Cette charte est prioritaire et s'applique à toutes les applications et à tous les services externes présents ou futurs.

Mon Univers est le centre unique de connexion, d'autorisations, d'intégrations, de données, de fichiers, de paramètres et de gestion. Toute nouvelle application ou intégration (Facebook, WhatsApp, Drive, YouTube, messageries et autres) doit réutiliser les services centraux Mon Univers et les API/OAuth officiels des fournisseurs. Ne jamais créer de système de connexion, stockage, projet Supabase ou bucket autonome. Chaque application conserve sa propre interface et son espace logique cloisonné, mais travaille sur les données centrales autorisées.

Vérifier l'état réel des intégrations avant de les annoncer comme opérationnelles. Ne pas simuler les capacités d'un fournisseur. Secrets et jetons côté serveur. Préserver les données ; aucune suppression ou migration sans autorisation explicite. GitHub + Cloudflare uniquement ; aucun Vercel ni Netlify.
