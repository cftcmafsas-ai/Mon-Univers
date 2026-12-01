# Service central de messagerie — mail-hub

La fonction Edge `mail-hub` centralise les métadonnées des boîtes, les jetons OAuth chiffrés, les messages synchronisés et l'envoi.

## Secrets requis

Configurer uniquement dans les secrets des fonctions Edge Supabase :

- `MAIL_GOOGLE_CLIENT_ID`
- `MAIL_GOOGLE_CLIENT_SECRET`
- `MAIL_MICROSOFT_CLIENT_ID`
- `MAIL_MICROSOFT_CLIENT_SECRET`
- `MAIL_ENCRYPTION_KEY` : 32 octets aléatoires encodés en Base64 (AES-256-GCM).

Ne jamais committer ces valeurs.

## URI de redirection OAuth

`https://mon-univers.rodolphetorrestirado.com/messagerie.html`

Enregistrer cette URI dans les consoles Google Cloud et Microsoft Entra pour les applications OAuth correspondantes. Accorder les scopes Gmail readonly/send et Microsoft User.Read, Mail.ReadWrite, Mail.Send, offline_access.

## Actions

- `discover` : reconnaît les domaines connus et vérifie les MX pour Google Workspace / Microsoft 365.
- `accounts` : retourne les comptes de l'utilisateur authentifié.
- `oauth-start` / `oauth-complete` : flux OAuth2 avec PKCE et état à usage unique.
- `sync` : synchronise les messages Gmail ou Microsoft Graph.
- `messages` : renvoie les messages du compte utilisateur.
- `send` : envoie via Gmail API ou Microsoft Graph.

Yahoo, iCloud, Orange, SFR, Free, Bouygues, La Poste et GMX ont leurs paramètres de découverte catalogués mais nécessitent encore la passerelle IMAP/SMTP sécurisée. Proton Mail requiert Proton Mail Bridge. Aucun compte de ces fournisseurs ne doit être affiché comme connecté avant authentification et synchronisation réussies.
