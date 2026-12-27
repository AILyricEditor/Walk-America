-- Walk Across America - user achievement ownership (Phase 1).
--
-- Run manually in the Supabase SQL Editor. Safe to re-run.
--
-- Records which authenticated user has earned which achievement definition.
-- Ownership is keyed by the stable achievement id (public.achievements.id) so
-- admin edits to an achievement's name/description/artwork/reward do not
-- require copying data here. Earning/evaluation logic, EXP totals, triggers,
-- and award RPCs are intentionally out of scope for this phase.
--
-- Prerequisite: supabase/migrations/0010_achievements.sql must have been run
-- (creates public.achievements).

create table if not exists public.user_achievements (
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_id uuid not null references public.achievements (id) on delete restrict,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

comment on table public.user_achievements is
  'Earned achievement ownership. One row per user+achievement. Clients may only read their own rows; rows are not client-writable.';

comment on column public.user_achievements.user_id is
  'Owner of the earned achievement (auth.users.id).';

comment on column public.user_achievements.achievement_id is
  'Stable achievement definition id (public.achievements.id).';

comment on column public.user_achievements.earned_at is
  'When the achievement was earned (server-side timestamp).';

create index if not exists user_achievements_achievement_id_idx
  on public.user_achievements (achievement_id);

alter table public.user_achievements enable row level security;

-- Authenticated users may read only their own rows. No insert/update/delete
-- grants or policies are created, so direct client writes are denied by RLS.
revoke all on table public.user_achievements from anon;
revoke all on table public.user_achievements from authenticated;
grant select on table public.user_achievements to authenticated;

drop policy if exists "Users can view their own earned achievements" on public.user_achievements;
create policy "Users can view their own earned achievements"
  on public.user_achievements
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
