# Raccordement automatique des applications à Mon Univers

Les applications fonctionnelles sont inscrites dans `public.managed_apps` et leurs droits dans `public.app_access`. Les sites de présentation (notamment GoPro et Guérisseur de l’Âme) ne sont pas des applications gérées et ne doivent pas être enregistrés.

## Session unique Mon Univers — protocole d'intégration

Mon Univers est le point d'authentification central. Les applications gérées utilisent le même projet Supabase Auth :
`lsvfgknxxbhpsgptfxwt`.

Lorsqu'une application externe est ouverte depuis le bureau intégré de Mon Univers :

1. `applications.html` récupère le JWT de la session Mon Univers par le canal `BroadcastChannel` local.
2. Le navigateur appelle `create-app-session` avec le JWT central et le slug de l'application demandée.
3. La fonction vérifie le JWT avec Auth, contrôle le droit actif dans `app_access`, puis vérifie que l'URL de destination est un sous-domaine HTTPS officiel.
4. Elle génère un lien temporaire Supabase Auth et transmet uniquement son `token_hash` à l'application cible, dans le fragment de l'URL.
5. L'application cible échange ce code avec `auth.verifyOtp({ token_hash, type: "magiclink" })`, puis vérifie sa session et son propre droit `app_access`.
6. Le client Supabase de chaque application stocke sa session dans `sessionStorage`, avec renouvellement automatique pendant la durée de vie de l'onglet.

Le code temporaire est consommé par l'application cible et retiré de l'URL avec `history.replaceState`. Il ne doit pas être écrit dans les journaux ni conservé dans une base de données applicative.

### État des raccordements vérifiés dans les dépôts

- **Mon Nuage** : `assets/central-auth.js` traite le `token_hash`, utilise `sessionStorage` et vérifie `app_access` pour `mon-nuage`.
- **Ma Gestion Web** : `login.html` traite le `token_hash` avant d'ouvrir l'espace `/gestion`. L'accès intégré est préalablement contrôlé par `create-app-session`.
- **Ma Musique** : `mem-backend.js` traite le `token_hash`, vérifie l'utilisateur et le droit `ma-musique`, puis charge les préférences centrales.
- **Espace Créatif** : son initialisation traite le `token_hash`, vérifie l'utilisateur et le droit `espace-creatif`.
- **Agenda, NAVE Messagerie et NAVE Navigation** : modules internes au domaine Mon Univers ; ils réutilisent la session centrale du même onglet.

Les applications ne doivent pas créer un compte séparé ni demander une seconde connexion lorsqu'elles sont ouvertes depuis Mon Univers. Les pages de connexion directes éventuellement conservées servent uniquement à l'accès autonome autorisé ; la création et l'administration des comptes restent centralisées dans Mon Univers.

La session navigateur utilise `sessionStorage` et non `localStorage` pour les jetons d'authentification : elle est limitée à l'onglet et disparaît à la fermeture de celui-ci. Aucune session de confiance FIFOU ni aucun secret supplémentaire ne fait partie de ce protocole.

## Enregistrer une nouvelle application

Depuis une session administrateur Mon Univers, appeler la fonction Edge `register-managed-app` :

```json
{
  "slug": "nouvelle-application",
  "name": "Nouvelle application",
  "base_url": "https://nouvelle-application.rodolphetorrestirado.com/"
}
```

La fonction :
- vérifie la session Supabase et le droit administrateur ;
- limite les destinations aux sous-domaines HTTPS officiels ;
- crée/actualise `managed_apps` et le droit administrateur du créateur ;
- prépare un bucket privé `<slug>-private`.

Les services `app-records`, `app-preferences` et `app-storage` utilisent le registre et les droits centraux, sans liste fixe d'applications. Les fichiers restent privés, dans le dossier UUID du propriétaire. La suppression d'une application n'est pas automatisée : elle nécessite une procédure séparée d'inventaire et de conservation.

## Applications indépendantes raccordées à Mon Univers

**Contact Intelligent** est une application autonome hébergée sur `https://contact-intelligent.pages.dev/`. Elle garde son interface et son domaine propres, mais son accès est centralisé : le centre de pilotage appelle `create-app-session`, transmet un `token_hash` à usage unique, puis l’application échange ce code avec `verifyOtp`, contrôle son entrée `app_access` et utilise le même projet Supabase Auth, les mêmes tables centrales et le stockage commun. Un accès direct sans session renvoie vers `applications.html?open=contact-intelligent` pour obtenir le même transfert sécurisé. Le domaine Cloudflare Pages est autorisé explicitement dans CORS et dans la validation de destination ; aucune autre destination `pages.dev` n’est autorisée.

## Applications intégrées à Mon Univers

- `nave-navigateur` : interface `navigateur.html`, préférences dans `mon_univers_settings.preferences.nave`.
- `nave-messagerie` : interface `messagerie.html`, service de messagerie central `mail-hub`.
- `mon-univers-agenda` : module `agenda.html`, événements dans `mon_univers_settings.preferences.agenda.events`.

L'Agenda reste un module interne, sans domaine indépendant.

## FIFOU — raccordement obligatoire à chaque application

Toute page fonctionnelle d'une application gérée doit charger le panneau central FIFOU depuis le dépôt Mon Univers, sans créer de copie locale de son intelligence :

```html
<script src="https://mon-univers.rodolphetorrestirado.com/ai-panel.js?v=20261206-13" defer></script>
```

- Ajouter ce chargement à toutes les pages authentifiées de l'application, y compris les pages secondaires et les futures pages.
- Le panneau détecte le contexte de l'application et utilise le socle FIFOU central partagé.
- Sur le tableau de bord principal, la sphère FIFOU est placée dans la barre du Centre de contrôle, entre le titre du tableau de bord et les commandes de droite. Dans les autres applications, le même panneau reste accessible dans leur interface.
- Ne pas créer un assistant distinct, un modèle séparé ou une version locale de FIFOU pour une application.
- Toute nouvelle application enregistrée doit recevoir ce raccordement dans son modèle de page avant sa mise en service.
- Les fonctions réelles restent soumises aux connexions, droits, API et autorisations effectivement disponibles.

## Environnement spatial et gestionnaire de fenêtres — service commun pilotable par FIFOU

Toutes les pages authentifiées des applications gérées chargent le même composant central :

```html
<script src="https://mon-univers.rodolphetorrestirado.com/window-manager.js?v=20261206-4" defer></script>
```

Le composant crée un bureau spatial interne à Mon Univers, sans dépendre des fenêtres du système d'exploitation. Son dock horizontal, inspiré du Dock de macOS, présente les fenêtres ouvertes sous forme de grandes vignettes en mosaïque. L'utilisateur peut afficher une fenêtre ou sélectionner plusieurs vignettes pour composer un espace multi-fenêtres, puis les organiser automatiquement en mosaïque proportionnée. Les fenêtres peuvent être déplacées, agrandies, réduites et redimensionnées. Les interactions de déplacement utilisent les événements pointeur, compatibles souris et tactile ; le redimensionnement natif dépend des capacités du navigateur et de l'appareil.

Mon Univers est l'environnement numérique que le propriétaire manipule directement avec souris, clavier ou écran tactile. FIFOU est l'intelligence artificielle centrale : il peut demander au gestionnaire d'ouvrir des applications, organiser les fenêtres et transformer l'espace selon les capacités exposées par l'application. FIFOU et le propriétaire disposent ainsi des mêmes fonctions, par deux modes d'action distincts.

Les préférences centrales `preferences.windowManager` couvrent l'activation, la position du dock, sa taille, l'organisation automatique, les gestes tactiles et la sélection multiple. Toute nouvelle application doit reprendre ce raccordement commun. Les sites tiers qui interdisent l'affichage en iframe peuvent nécessiter une ouverture externe ; cette restriction est imposée par le service concerné.


Toutes les pages authentifiées des applications doivent également charger le gestionnaire autonome :

```html
<script src="https://mon-univers.rodolphetorrestirado.com/window-manager.js?v=20261206-4" defer></script>
```

Le gestionnaire présente les pages consultées sous forme de vignettes et peut positionner son rail à gauche, à droite, en haut ou en bas selon les paramètres centraux `preferences.windowManager`. Il reste un service d'interface indépendant de l'intelligence FIFOU. Toute nouvelle application et toute nouvelle page doivent hériter de ce raccordement. Le service organise les pages à l'intérieur de l'application web ; il ne contrôle pas les fenêtres système du navigateur ou du bureau.


## Administration centrale des utilisateurs

La page `utilisateurs.html` est le point d'entrée de gestion des comptes depuis Mon Univers. Elle utilise la fonction Edge `manage-central-users` pour :
- lister les profils et les accès par application appartenant au propriétaire ;
- inviter un utilisateur par e-mail depuis Supabase Auth ;
- créer ou actualiser son profil central ;
- attribuer le niveau administrateur, utilisateur ou lecteur sur une sélection d'applications ;
- modifier ou révoquer chaque accès depuis le registre `app_access`.

Le compte propriétaire ne peut pas être modifié ou révoqué depuis cette interface. Les invitations sont envoyées par le fournisseur d'identité central et redirigent vers le domaine officiel Mon Univers.
