-- Walk Across America - achievement drafts (work-in-progress).
--
-- *** Run after 0012_widen_achievement_trigger_types.sql.
-- Safe to re-run.
--
-- Drafts let admins save a partially completed achievement and come back later.
-- Unlike `achievements`, every field is optional so a draft can be saved at any
-- stage (empty, partially filled, or complete). Drafts are private to the admin
-- who created them.

create table if not exists public.achievement_drafts (
  id uuid primary key default gen_random_uuid(),
  name text check (name is null or char_length(name) <= 120),
  description text check (description is null or char_length(description) <= 1000),
  -- Storage path in the 'achievement-artwork' bucket (not a signed URL).
  image_path text check (image_path is null or char_length(trim(image_path)) > 0),
  exp_reward integer check (exp_reward is null or exp_reward >= 0),
  trigger_type text check (trigger_type is null or trigger_type in (
    'reach_landmark',
    'reach_any_landmark',
    'reach_landmarks_count',
    'reach_unique_landmarks_count',
    'visit_states_count',
    'steps_reached',
    'mileage_reached',
    'daily_miles',
    'daily_steps',
    'weekly_miles',
    'monthly_miles',
    'route_percent',
    'streak_days',
    'total_walk_days',
    'days_in_week',
    'days_in_month',
    'goal_met',
    'goals_completed',
    'achievements_earned',
    'earn_exp',
    'routes_completed',
    'complete_route'
  )),
  trigger_amount numeric check (trigger_amount is null or trigger_amount > 0),
  -- Optional landmark reference for reach_landmark drafts.
  landmark_id uuid references public.official_route_landmarks (id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists achievement_drafts_created_by_updated_at_idx
  on public.achievement_drafts (created_by, updated_at desc);

alter table public.achievement_drafts enable row level security;

revoke all on table public.achievement_drafts from anon;
grant select, insert, update, delete on table public.achievement_drafts to authenticated;

drop policy if exists "Admins can view own achievement drafts" on public.achievement_drafts;
create policy "Admins can view own achievement drafts"
  on public.achievement_drafts
  for select
  to authenticated
  using (
    created_by = (select auth.uid())
    and exists (select 1 from public.admins where admins.user_id = (select auth.uid()))
  );

drop policy if exists "Admins can create own achievement drafts" on public.achievement_drafts;
create policy "Admins can create own achievement drafts"
  on public.achievement_drafts
  for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (select 1 from public.admins where admins.user_id = (select auth.uid()))
  );

drop policy if exists "Admins can update own achievement drafts" on public.achievement_drafts;
create policy "Admins can update own achievement drafts"
  on public.achievement_drafts
  for update
  to authenticated
  using (
    created_by = (select auth.uid())
    and exists (select 1 from public.admins where admins.user_id = (select auth.uid()))
  )
  with check (
    created_by = (select auth.uid())
    and exists (select 1 from public.admins where admins.user_id = (select auth.uid()))
  );

drop policy if exists "Admins can delete own achievement drafts" on public.achievement_drafts;
create policy "Admins can delete own achievement drafts"
  on public.achievement_drafts
  for delete
  to authenticated
  using (
    created_by = (select auth.uid())
    and exists (select 1 from public.admins where admins.user_id = (select auth.uid()))
  );

drop trigger if exists achievement_drafts_set_updated_at on public.achievement_drafts;
create trigger achievement_drafts_set_updated_at
before update on public.achievement_drafts
for each row execute function public.set_updated_at();
