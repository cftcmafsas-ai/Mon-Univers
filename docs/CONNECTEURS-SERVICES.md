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
