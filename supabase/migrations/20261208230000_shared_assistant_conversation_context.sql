-- Mon Univers et FIFOU partagent l'historique de conversations du propriétaire.
-- app_slug sur ai_conversations conserve le contexte d'origine.
-- context_app_slug sur chaque message trace le contexte actif au moment du tour.
alter table public.ai_messages
  add column if not exists context_app_slug text;

update public.ai_messages m
set context_app_slug = c.app_slug
from public.ai_conversations c
where c.id = m.conversation_id
  and m.context_app_slug is null;

create index if not exists ai_messages_conversation_context_created_idx
  on public.ai_messages (conversation_id, context_app_slug, created_at asc);

comment on column public.ai_conversations.app_slug is
  'Contexte applicatif d’origine de la conversation ; la conversation appartient au propriétaire et peut être reprise depuis Mon Univers ou FIFOU.';

comment on column public.ai_messages.context_app_slug is
  'Contexte applicatif actif au moment de ce message ; ne constitue jamais une autorisation d’accès.';
