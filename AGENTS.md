# Instructions obligatoires — dépôt Mon Univers

Avant toute intervention, lire intégralement `ARCHITECTURE-MON-UNIVERS.md` et `REGLE-GENERALE-MON-UNIVERS.md`.

Mon Univers est l'unique centre d'identité, d'authentification, de permissions, de données, de fichiers, de paramètres, de connecteurs, de sauvegardes et de pilotage.

Les sept outils fonctionnels sont :
1. Mon Nuage — Messages et Documents (`mon-nuage`)
2. Ma Gestion Web (`ma-gestion-web`)
3. Mon Univers TV (`mon-univers-tv`)
4. Ma Musique (`ma-musique`)
5. Espace Créatif (`espace-creatif`)
6. GoPro (`go-pro`)
7. Guérisseur de l'Âme (`guerisseur-de-lame`)

Ces interfaces peuvent rester accessibles par leur domaine officiel, mais elles ne sont jamais des autorités autonomes. Depuis Mon Univers, elles doivent fonctionner dans l'environnement central sans imposer une nouvelle connexion ni ouvrir un parcours extérieur inutile. L'Agenda, NAVE Navigateur et NAVE Messagerie restent des modules internes/techniques de Mon Univers, distincts des sept outils.

Règles techniques :
- Un seul projet Supabase central : `lsvfgknxxbhpsgptfxwt`.
- Un seul bucket privé central `mon-univers`; cloisonnement par utilisateur, `app_slug`, chemin et politiques RLS/Storage. Ne jamais créer un bucket par application.
- Le registre `managed_apps`/`app_access` doit contenir les sept outils fonctionnels et être la source d'autorisation. Les droits de services sont accordés au moindre privilège, jamais en bloc par défaut.
- Aucune base, authentification, stockage métier, sauvegarde ou session indépendante dans un outil.
- `localStorage`, IndexedDB et Cache API ne peuvent contenir que des préférences/cache temporaires non autoritaires. Aucun fichier métier ni donnée de référence ne doit y rester durablement.
- Les secrets et jetons de fournisseurs restent côté serveur. Les intégrations utilisent les API/OAuth officiels et leurs scopes réels.
- Ne pas supprimer un ancien projet, une table, une fonction, un bucket ou un objet avant inventaire des dépendances et remplacement vérifié.
- GitHub + Cloudflare uniquement ; aucun déploiement Vercel/Netlify.
- AFCC Céramique est hors périmètre absolu : ne pas inspecter, modifier, auditer ou supprimer quoi que ce soit dans ce projet.
- Ne jamais annoncer une intégration, une migration ou un test réussi sans preuve réelle.
