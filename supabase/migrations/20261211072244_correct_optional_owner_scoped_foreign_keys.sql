-- Keep nullable relation columns nullable without nullifying the owner id.
alter table public.central_documents drop constraint if exists central_documents_owner_storage_file_fk;
alter table public.central_documents add constraint central_documents_owner_storage_file_fk
  foreign key(owner_id,storage_file_id) references public.storage_file_index(owner_id,id)
  on delete set null (storage_file_id) not valid;
alter table public.central_documents validate constraint central_documents_owner_storage_file_fk;

alter table public.document_facts drop constraint if exists document_facts_owner_category_fk;
alter table public.document_facts add constraint document_facts_owner_category_fk
  foreign key(owner_id,category_id) references public.document_categories(owner_id,id)
  on delete set null (category_id) not valid;
alter table public.document_facts validate constraint document_facts_owner_category_fk;

alter table public.document_processing_events drop constraint if exists document_processing_events_owner_document_fk;
alter table public.document_processing_events add constraint document_processing_events_owner_document_fk
  foreign key(owner_id,document_id) references public.central_documents(owner_id,id)
  on delete set null (document_id) not valid;
alter table public.document_processing_events validate constraint document_processing_events_owner_document_fk;

do $$
begin
  if not exists(select 1 from pg_constraint where conname='central_contacts_owner_photo_file_fk') then
    alter table public.central_contacts add constraint central_contacts_owner_photo_file_fk
      foreign key(owner_id,photo_file_id) references public.storage_file_index(owner_id,id)
      on delete set null (photo_file_id) not valid;
  end if;
  if not exists(select 1 from pg_constraint where conname='central_contact_documents_owner_interaction_fk') then
    alter table public.central_contact_documents add constraint central_contact_documents_owner_interaction_fk
      foreign key(owner_id,interaction_id) references public.central_contact_interactions(owner_id,id)
      on delete set null (interaction_id) not valid;
  end if;
end $$;
alter table public.central_contacts validate constraint central_contacts_owner_photo_file_fk;
alter table public.central_contact_documents validate constraint central_contact_documents_owner_interaction_fk;
