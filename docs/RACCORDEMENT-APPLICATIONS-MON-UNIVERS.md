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
- ne crée aucun bucket par application ; les fichiers utilisent le bucket privé unique `mon-univers-private` ;\n- l’isolation par application est assurée par le chemin `<user_id>/<app_slug>/...` et les politiques RLS centrales.

Les services `app-records`, `app-preferences` et `app-storage` utilisent le registre et les droits centraux, sans liste fixe d'applications. Les fichiers restent privés, dans le dossier UUID du propriétaire. La suppression d'une application n'est pas automatisée : elle nécessite une procédure séparée d'inventaire et de conservation.

## Applications intégrées à Mon Univers

- `nave-navigateur` : interface `navigateur.html`, préférences dans `mon_univers_settings.preferences.nave`.
- `nave-messagerie` : interface `messagerie.html`, service de messagerie central `mail-hub`.
- `mon-univers-agenda` : module `agenda.html`, événements dans `mon_univers_settings.preferences.agenda.events`.

L'Agenda reste un module interne, sans domaine indépendant.
