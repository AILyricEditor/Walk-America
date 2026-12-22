-- Walk Across America - avatar image storage.
--
-- Run this in the Supabase SQL Editor (or via a linked Supabase CLI).
-- It is written to be safe to re-run.
--
-- Avatars live in a public read bucket, namespaced by user id:
--   avatars/<user_id>/avatar-<timestamp>.<ext>
-- Only the owning user can upload into their own folder.

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "Avatar images are publicly readable" on storage.objects;
create policy "Avatar images are publicly readable"
  on storage.objects
  for select
  to public
  using (bucket_id = 'avatars');

drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
