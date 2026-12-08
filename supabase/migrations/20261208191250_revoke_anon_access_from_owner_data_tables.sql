-- Keep owner-scoped application data inaccessible to anonymous API clients.
-- RLS remains enabled; authenticated users continue to be filtered by their
-- existing owner_id/user_id policies.
REVOKE ALL PRIVILEGES ON TABLE
  public.files,
  public.folders,
  public.photo_contacts,
  public.photo_collections,
  public.photo_collection_items,
  public.storage_file_index
FROM anon;
