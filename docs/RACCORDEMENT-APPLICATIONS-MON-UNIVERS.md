# Raccordement automatique des applications à Mon Univers

Les applications fonctionnelles sont inscrites dans `public.managed_apps` et leurs droits dans `public.app_access`. Les sites de présentation (notamment GoPro et Guérisseur de l’Âme) ne sont pas des applications gérées et ne doivent pas être enregistrés.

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

## Gestionnaire de fenêtres — service commun distinct de FIFOU

Toutes les pages authentifiées des applications doivent également charger le gestionnaire autonome :

```html
<script src="https://mon-univers.rodolphetorrestirado.com/window-manager.js?v=20261206-1" defer></script>
```

Le gestionnaire présente les pages consultées sous forme de vignettes et peut positionner son rail à gauche, à droite, en haut ou en bas selon les paramètres centraux `preferences.windowManager`. Il reste un service d'interface indépendant de l'intelligence FIFOU. Toute nouvelle application et toute nouvelle page doivent hériter de ce raccordement. Le service organise les pages à l'intérieur de l'application web ; il ne contrôle pas les fenêtres système du navigateur ou du bureau.
