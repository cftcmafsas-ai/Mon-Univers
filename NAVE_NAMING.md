# Référence officielle de nommage NAVE

Ce document constitue la référence unique et figée pour tous les noms liés à NAVE. Ne modifier aucun nom sans instruction explicite de l'utilisateur.

| Élément | Navigateur | Messagerie |
|---|---|---|
| Dossier GitHub | `nave/` | `messagerie/` |
| Worker Cloudflare | `nave` | — |
| Projet Cloudflare Pages | `nave-navigateur` | `nave-messagerie` |
| URL publique | `nave-navigateur.rodolphetorrestirado.com` | `nave-messagerie.rodolphetorrestirado.com` |
| Redirect URI OAuth | — | `https://nave-messagerie.rodolphetorrestirado.com/` |

## Règles strictes

- Les dossiers GitHub restent `nave/` et `messagerie/`. Ne pas les renommer.
- Le Worker Cloudflare reste `nave`. Ne pas le renommer.
- Partout ailleurs (Cloudflare Pages, URL, redirect URIs et CORS), utiliser exclusivement `nave-navigateur` et `nave-messagerie`.
- Cette référence ne peut être modifiée que sur instruction explicite de l'utilisateur.
