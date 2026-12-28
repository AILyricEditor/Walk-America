-- Walk Across America - user_achievements.seen_at (achievement unlock popup tracking).
--
-- Run manually in the Supabase SQL Editor. Safe to re-run.
--
-- `seen_at` is NULL until the user dismisses the achievement-unlocked popup
-- for that earned achievement, at which point it is set to the current
-- timestamp. The database row is the cross-device source of truth: once seen
-- on one device, the popup no longer appears on any device. Existing rows
-- remain NULL (no backfill), so achievements earned before this migration
-- are presented once and then marked seen.
--
-- This migration does not touch the `achievements` table or any
-- achievement-awarding logic (`award_achievement` still only inserts the
-- ownership row, with seen_at left NULL).
--
-- Prerequisite: supabase/migrations/0011_user_achievements.sql must have been run
-- (creates public.user_achievements with RLS enabled and select-only grants).

alter table public.user_achievements
  add column if not exists seen_at timestamptz default null;

comment on column public.user_achievements.seen_at is
  'When the user dismissed the achievement-unlocked popup for this earned achievement. NULL means not yet presented/acknowledged.';

-- Clients may update only the seen_at column of their own rows, and only to
-- acknowledge a popup. Ownership/earned_at columns stay server-controlled.
revoke all on table public.user_achievements from anon;
grant select on table public.user_achievements to authenticated;
grant update (seen_at) on table public.user_achievements to authenticated;

drop policy if exists "Users can mark their own earned achievements as seen" on public.user_achievements;
create policy "Users can mark their own earned achievements as seen"
  on public.user_achievements
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
