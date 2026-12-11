-- Owner-scoped relationships across central contacts, documents and files.
create unique index if not exists central_contacts_owner_id_pair_uq on public.central_contacts(owner_id,id);
create unique index if not exists central_documents_owner_id_pair_uq on public.central_documents(owner_id,id);
create unique index if not exists document_categories_owner_id_pair_uq on public.document_categories(owner_id,id);
create unique index if not exists storage_file_index_owner_id_pair_uq on public.storage_file_index(owner_id,id);
create unique index if not exists central_contact_interactions_owner_id_pair_uq on public.central_contact_interactions(owner_id,id);
create unique index if not exists document_duplicate_groups_owner_id_pair_uq on public.document_duplicate_groups(owner_id,id);

do $$
begin
  if not exists(select 1 from pg_constraint where conname='central_documents_owner_storage_file_fk') then
    alter table public.central_documents add constraint central_documents_owner_storage_file_fk
      foreign key(owner_id,storage_file_id) references public.storage_file_index(owner_id,id) on delete set null not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='central_contact_sources_owner_contact_fk') then
    alter table public.central_contact_sources add constraint central_contact_sources_owner_contact_fk
      foreign key(owner_id,contact_id) references public.central_contacts(owner_id,id) on delete cascade not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='central_contact_interactions_owner_contact_fk') then
    alter table public.central_contact_interactions add constraint central_contact_interactions_owner_contact_fk
      foreign key(owner_id,contact_id) references public.central_contacts(owner_id,id) on delete cascade not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='central_contact_documents_owner_contact_fk') then
    alter table public.central_contact_documents add constraint central_contact_documents_owner_contact_fk
      foreign key(owner_id,contact_id) references public.central_contacts(owner_id,id) on delete cascade not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='central_contact_documents_owner_document_fk') then
    alter table public.central_contact_documents add constraint central_contact_documents_owner_document_fk
      foreign key(owner_id,document_id) references public.central_documents(owner_id,id) on delete cascade not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='document_facts_owner_document_fk') then
    alter table public.document_facts add constraint document_facts_owner_document_fk
      foreign key(owner_id,document_id) references public.central_documents(owner_id,id) on delete cascade not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='document_facts_owner_category_fk') then
    alter table public.document_facts add constraint document_facts_owner_category_fk
      foreign key(owner_id,category_id) references public.document_categories(owner_id,id) on delete set null not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='document_category_assignments_owner_document_fk') then
    alter table public.document_category_assignments add constraint document_category_assignments_owner_document_fk
      foreign key(owner_id,document_id) references public.central_documents(owner_id,id) on delete cascade not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='document_category_assignments_owner_category_fk') then
    alter table public.document_category_assignments add constraint document_category_assignments_owner_category_fk
      foreign key(owner_id,category_id) references public.document_categories(owner_id,id) on delete cascade not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='document_duplicate_groups_owner_file_fk') then
    alter table public.document_duplicate_groups add constraint document_duplicate_groups_owner_file_fk
      foreign key(owner_id,canonical_file_id) references public.storage_file_index(owner_id,id) on delete restrict not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='document_duplicate_actions_owner_group_fk') then
    alter table public.document_duplicate_actions add constraint document_duplicate_actions_owner_group_fk
      foreign key(owner_id,duplicate_group_id) references public.document_duplicate_groups(owner_id,id) on delete cascade not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='document_duplicate_actions_owner_canonical_fk') then
    alter table public.document_duplicate_actions add constraint document_duplicate_actions_owner_canonical_fk
      foreign key(owner_id,canonical_file_id) references public.storage_file_index(owner_id,id) on delete restrict not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='document_duplicate_actions_owner_duplicate_fk') then
    alter table public.document_duplicate_actions add constraint document_duplicate_actions_owner_duplicate_fk
      foreign key(owner_id,duplicate_file_id) references public.storage_file_index(owner_id,id) on delete restrict not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='document_processing_events_owner_document_fk') then
    alter table public.document_processing_events add constraint document_processing_events_owner_document_fk
      foreign key(owner_id,document_id) references public.central_documents(owner_id,id) on delete set null not valid;
  end if;
end $$;

alter table public.central_contact_sources validate constraint central_contact_sources_owner_contact_fk;
alter table public.central_contact_interactions validate constraint central_contact_interactions_owner_contact_fk;
alter table public.central_contact_documents validate constraint central_contact_documents_owner_contact_fk;
alter table public.central_contact_documents validate constraint central_contact_documents_owner_document_fk;
alter table public.document_facts validate constraint document_facts_owner_document_fk;
alter table public.document_category_assignments validate constraint document_category_assignments_owner_document_fk;
alter table public.document_category_assignments validate constraint document_category_assignments_owner_category_fk;
alter table public.document_duplicate_groups validate constraint document_duplicate_groups_owner_file_fk;
alter table public.document_duplicate_actions validate constraint document_duplicate_actions_owner_group_fk;
alter table public.document_duplicate_actions validate constraint document_duplicate_actions_owner_canonical_fk;
alter table public.document_duplicate_actions validate constraint document_duplicate_actions_owner_duplicate_fk;
