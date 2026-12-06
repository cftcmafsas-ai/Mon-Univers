# Intégrer FIFOU dans une application — contrat universel

Ce guide concerne toutes les applications existantes et futures, y compris celles créées après la mise en place du socle universel.

## Principe

Une application ne possède pas sa propre copie du catalogue, de l'intelligence ou du moteur FIFOU. Elle charge le SDK commun publié par Mon Univers et lui transmet son client Supabase déjà authentifié ainsi que son slug officiel.

## Intégration de base

Charger le SDK central depuis le domaine Mon Univers :

```html
<script src="https://mon-univers.rodolphetorrestirado.com/fifou-sdk.js" defer></script>
```

Dans le module qui possède déjà le client Supabase authentifié, déclarer le slug de l'application et connecter FIFOU :

```js
window.MON_UNIVERS_APP_SLUG = "slug-officiel";
await window.FIFOU.connect({
  supabase: supabase,
  appSlug: window.MON_UNIVERS_APP_SLUG
});
```

Remplacer `slug-officiel` par le slug enregistré dans `managed_apps`. Ne pas créer un slug local différent.

## Recevoir le catalogue complet

```js
const capabilities = window.FIFOU.getCapabilities();
const searchCapability = window.FIFOU.getCapability("list_files");

window.FIFOU.on("catalog-ready", ({ capabilities, catalog_version }) => {
  // Mettre à jour l'interface et les outils visibles à partir du catalogue central.
});

window.FIFOU.on("catalog-updated", ({ capabilities, catalog_version }) => {
  // Une nouvelle version du catalogue est arrivée : actualiser l'interface.
});
```

Le SDK recharge le catalogue au démarrage, après les changements de session et périodiquement lorsque la page est visible. Le catalogue est conservé uniquement en mémoire dans la page : aucune copie locale persistante n'est créée.

## Règles d'intégration

- Le SDK et le catalogue ne doivent pas être copiés ou modifiés séparément dans chaque application.
- Toute application doit utiliser le client Supabase authentifié de sa session Mon Univers.
- L'application doit être inscrite dans `managed_apps` et les droits utilisateur doivent exister dans `app_access`.
- Les capacités sont présentées dans toutes les applications. Leur exécution continue de vérifier les droits, les permissions propres à l'utilisateur, le contexte applicatif et les confirmations requises.
- Le SDK n'accorde aucun droit supplémentaire et ne fournit aucun jeton secret.
- Les services externes (Facebook, Instagram, Freebox, etc.) passent par les connecteurs officiels centralisés de Mon Univers ; les fonctions réellement disponibles dépendent des API, des autorisations et du fournisseur.
- Une nouvelle application doit charger ce même SDK dès son modèle de création. Elle ne doit pas reconstruire FIFOU.

## Statut

Ce contrat est préparé sur la branche prototype/fifou-universal-core. Le SDK et la passerelle ne sont pas encore déployés en production. L'URL du script ne sera opérationnelle qu'après déploiement de cette branche selon la procédure de mise en service.


## Profil et mémoire évolutive

Le contexte d'une conversation peut transmettre `context_id` pour identifier un dossier ou un espace. Le service central FIFOU charge alors les préférences générales, celles de l'application et celles de ce dossier. Le niveau le plus précis prévaut. Les applications peuvent définir `window.MON_UNIVERS_CONTEXT_ID` avant le chargement du panneau pour identifier le dossier actif ; sans identifiant de dossier, FIFOU ne charge pas de préférence propre à un dossier.

Après la première authentification du propriétaire, le panneau ouvre FIFOU et lance l'accueil vocal de découverte. L'orchestrateur demande les besoins progressivement et utilise les outils universels `remember_preference` et `complete_owner_discovery` pour enregistrer les réponses confirmées. La personne peut toujours écrire à la place de parler.
