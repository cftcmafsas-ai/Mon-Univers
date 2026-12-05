# Connecteurs de services — état technique

Cette note complète `REGLE-GENERALE-MON-UNIVERS.md`. Tous les connecteurs passent par la fonction centrale Supabase `service-connections`, le registre `public.service_connections` et le flux OAuth central de Mon Univers.

## Connecteurs présents dans le backend

- Facebook : OAuth Meta ; profil et pages Facebook autorisées. Les capacités de gestion/publication dépendent des permissions Meta réellement accordées et de la revue de l'application.
- Instagram : OAuth Meta ; comptes professionnels liés à une page Facebook. Ne couvre pas un compte Instagram personnel sans les prérequis Meta.
- WhatsApp Business : OAuth Meta et découverte des comptes WhatsApp Business / numéros professionnels. **Ce connecteur ne donne pas accès aux conversations du WhatsApp personnel ni à l'historique privé.** L'envoi API est soumis aux règles Meta, aux modèles et aux permissions Business.
- Google / Gmail : connecteur de compte Google et intégration Gmail déjà présente.
- Google Drive : nouveau connecteur OAuth Google avec scope `drive.readonly`, lecture des métadonnées et liste des fichiers autorisés.
- YouTube : nouveau connecteur OAuth Google avec scope `youtube.readonly`, lecture des informations de la chaîne autorisée.
- Microsoft / Outlook, Yahoo Mail et TikTok : connecteurs existants avec capacités limitées aux scopes et actions codés.

## Google Drive et YouTube — limites de la première version

- Drive : lecture de liste et métadonnées seulement ; pas encore d'import, upload, déplacement, modification ni suppression dans Drive.
- YouTube : lecture des informations de chaîne seulement ; pas encore de lecture de playlists/vidéos détaillées, publication ni gestion.
- Les deux utilisent les secrets OAuth Google existants `SERVICE_GOOGLE_CLIENT_ID` et `SERVICE_GOOGLE_CLIENT_SECRET` (avec compatibilité de repli sur les secrets Gmail existants).
- L'URI de retour OAuth doit rester exactement `https://mon-univers.rodolphetorrestirado.com/connexion-services.html`.
- Les scopes Google Drive et YouTube doivent être activés dans Google Cloud Console et autorisés sur l'écran de consentement OAuth. Si Google impose une vérification d'application ou place les scopes en mode test, seuls les comptes de test autorisés pourront se connecter.
- L'accès API dépend de l'activation des API Google Drive et YouTube Data API v3 dans le projet Google Cloud.
- Aucune connexion n'est considérée comme opérationnelle avant un vrai test OAuth avec un compte utilisateur autorisé.

## Fichiers et déploiement

- Backend : `supabase/functions/service-connections/index.ts`.
- Interface de recherche/catalogue : `applications.html`.
- Vue des services connectés : `service-app.html`.
- Projet Supabase central : `lsvfgknxxbhpsgptfxwt`.
- Déploiement Supabase de `service-connections` confirmé actif en version 33 avec JWT obligatoire.
- Les fichiers front-end sont versionnés dans GitHub ; le déploiement Cloudflare dépend de la configuration automatique du dépôt et doit être vérifié séparément.

## À tester ensuite

1. Vérifier les secrets Google OAuth et les API/scopes activés dans Google Cloud.
2. Tester une connexion réelle Google Drive, lister les fichiers et vérifier les liens.
3. Tester une connexion réelle YouTube et récupérer la chaîne.
4. Tester Facebook Pages et WhatsApp Business avec des comptes Meta de test.
5. Contrôler les erreurs OAuth, les refresh tokens et les permissions après révocation.
6. Ajouter les actions Drive/YouTube supplémentaires seulement après validation des permissions et des besoins.

Ne jamais présenter la version actuelle comme une intégration complète des services Google ou Meta.


## Règle de catalogue universel et distinction WhatsApp

Le catalogue « Applications complémentaires » n'est pas limité à une liste fermée. Il doit couvrir les applications, plateformes, opérateurs, fournisseurs d'accès et fournisseurs de messagerie qui disposent d'un compte utilisateur. Les recherches doivent permettre de retrouver les services connus et d'ajouter progressivement de nouveaux connecteurs sans changer le principe général.

Chaque fiche doit indiquer honnêtement son mode réel :
- **Connexion centralisée OAuth/API** : bouton « Connecter », redirection vers le fournisseur officiel, consentement, retour Mon Univers, compte listé comme connecté seulement après validation du backend.
- **Connexion via NAVE Messagerie** : ajout du compte e-mail avec les protocoles et méthodes réellement pris en charge par le fournisseur ; l'adresse connectée est ensuite visible dans Mon Univers.
- **Session web externe** : bouton « Connecter » qui ouvre le site officiel pour une authentification dans ce service. Ce mode n'est pas une connexion OAuth centralisée et ne donne pas automatiquement accès aux données du compte dans Mon Univers.
- **Accès non disponible** : ne pas afficher « connecté » ni simuler une autorisation ; expliquer la limite et conserver un accès officiel si pertinent.

WhatsApp doit toujours apparaître en deux entrées distinctes :
1. **WhatsApp personnel** : ouverture de WhatsApp Web et authentification officielle par QR code depuis le téléphone. Cela n'est pas un connecteur API personnel centralisé ; ne jamais prétendre pouvoir lire ou synchroniser les conversations personnelles par une API non disponible.
2. **WhatsApp Business** : connecteur OAuth Meta distinct, soumis à la configuration Meta, aux autorisations Business et aux règles de la plateforme.

La même logique s'applique à Free, Freebox, Free Mobile, Orange, SFR, Bouygues Telecom, La Poste, iCloud, Proton, GMX et tout autre fournisseur : distinguer accès au portail client, ajout d'une adresse e-mail et véritable connecteur OAuth/API. Le bouton doit décrire l'action réellement exécutée.
