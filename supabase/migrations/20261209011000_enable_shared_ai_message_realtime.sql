-- Enable INSERT events for the shared conversation message stream.
-- The client still uses a five-second reconciliation fallback if Realtime is unavailable.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'ai_messages'
  ) then
    alter publication supabase_realtime add table public.ai_messages;
  end if;
end
$$;
