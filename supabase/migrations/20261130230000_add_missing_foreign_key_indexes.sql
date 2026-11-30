-- Improve joins and deletes across the central workspace by indexing
-- foreign-key columns that were not covered by an existing leading index.
create index if not exists files_user_id_idx on public.files(user_id);
create index if not exists folders_parent_id_idx on public.folders(parent_id);
create index if not exists folders_user_id_idx on public.folders(user_id);
create index if not exists photo_collection_exclusions_collection_user_idx on public.photo_collection_exclusions(collection_id,user_id);
create index if not exists photo_collection_exclusions_file_user_idx on public.photo_collection_exclusions(file_id,user_id);
create index if not exists photo_collection_exclusions_user_id_idx on public.photo_collection_exclusions(user_id);
create index if not exists photo_collection_items_collection_user_idx on public.photo_collection_items(collection_id,user_id);
create index if not exists photo_collection_items_file_user_idx on public.photo_collection_items(file_id,user_id);
create index if not exists photo_collection_items_user_id_idx on public.photo_collection_items(user_id);
create index if not exists photo_collections_contact_user_idx on public.photo_collections(contact_id,user_id);
create index if not exists photo_collections_user_id_idx on public.photo_collections(user_id);
create index if not exists photo_contacts_user_id_idx on public.photo_contacts(user_id);
create index if not exists storage_file_replicas_file_id_idx on public.storage_file_replicas(file_id);
create index if not exists storage_sync_conflicts_file_id_idx on public.storage_sync_conflicts(file_id);
create index if not exists storage_sync_conflicts_job_id_idx on public.storage_sync_conflicts(job_id);
