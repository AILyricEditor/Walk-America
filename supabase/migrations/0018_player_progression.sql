-- Walk Across America - permanent player level progression (Phase 1 backend).
--
-- Run manually in the Supabase SQL Editor. Safe to re-run.
--
-- Total EXP is NEVER stored: it is always derived as
-- SUM(achievements.exp_reward) over the authenticated user's
-- user_achievements rows (the same derivation the client already uses).
-- `user_progression.current_level` is only the persisted result of the last
-- synchronization; `user_level_history` records each level (2+) reached.
--
-- Progression curve (cumulative total EXP required to reach level N):
--   (N - 1) * starting_exp_requirement
--     + exp_increase_per_level * (N - 1) * (N - 2) / 2
-- With the seeded settings (250 / 100): L2=250, L3=600, L4=1050, L5=1600.
-- There is no maximum level.
--
-- Writes happen only through the SECURITY DEFINER RPCs below
-- (sync_user_progression, mark_user_level_seen). Clients get no insert or
-- update grants on user_progression / user_level_history, so levels and
-- history cannot be modified directly.
--
-- Prerequisites:
-- - 0010_achievements.sql (public.achievements)
-- - 0011_user_achievements.sql (public.user_achievements)
-- - 0017_user_achievements_seen_at.sql is NOT required by this migration;
--   EXP is summed over earned rows regardless of popup seen state.
-- - Existing users need no backfill: sync_user_progression creates their
--   user_progression row and level history on first call.

-- ---------------------------------------------------------------------------
-- Progression configuration (single row, centrally adjustable)
-- ---------------------------------------------------------------------------
create table if not exists public.progression_settings (
  id text primary key check (id = 'default'),
  -- EXP needed to go from level 1 to level 2.
  starting_exp_requirement integer not null default 250
    check (starting_exp_requirement > 0),
  -- Each subsequent level costs this much more than the previous one.
  exp_increase_per_level integer not null default 100
    check (exp_increase_per_level >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.progression_settings is
  'Singleton progression curve configuration (id = ''default''). Editable by administrators only.';

insert into public.progression_settings (id, starting_exp_requirement, exp_increase_per_level)
values ('default', 250, 100)
on conflict (id) do nothing;

alter table public.progression_settings enable row level security;

revoke all on table public.progression_settings from anon;
grant select, insert, update, delete on table public.progression_settings to authenticated;

drop policy if exists "Signed-in users can view progression settings" on public.progression_settings;
create policy "Signed-in users can view progression settings"
  on public.progression_settings
  for select
  to authenticated
  using (true);

drop policy if exists "Admins can create progression settings" on public.progression_settings;
create policy "Admins can create progression settings"
  on public.progression_settings
  for insert
  to authenticated
  with check (exists (
    select 1 from public.admins where admins.user_id = (select auth.uid())
  ));

drop policy if exists "Admins can update progression settings" on public.progression_settings;
create policy "Admins can update progression settings"
  on public.progression_settings
  for update
  to authenticated
  using (exists (
    select 1 from public.admins where admins.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.admins where admins.user_id = (select auth.uid())
  ));

drop policy if exists "Admins can delete progression settings" on public.progression_settings;
create policy "Admins can delete progression settings"
  on public.progression_settings
  for delete
  to authenticated
  using (exists (
    select 1 from public.admins where admins.user_id = (select auth.uid())
  ));

drop trigger if exists progression_settings_set_updated_at on public.progression_settings;
create trigger progression_settings_set_updated_at
before update on public.progression_settings
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Per-user persisted progression result (no EXP stored here)
-- ---------------------------------------------------------------------------
create table if not exists public.user_progression (
  user_id uuid primary key references auth.users (id) on delete cascade,
  current_level integer not null default 1 check (current_level >= 1),
  updated_at timestamptz not null default now()
);

comment on table public.user_progression is
  'Persisted current level per user, maintained only by sync_user_progression(). Total EXP is derived from user_achievements and never stored.';

alter table public.user_progression enable row level security;

-- Read-only for clients; all writes go through the SECURITY DEFINER RPC.
revoke all on table public.user_progression from anon;
revoke all on table public.user_progression from authenticated;
grant select on table public.user_progression to authenticated;

drop policy if exists "Users can view their own progression" on public.user_progression;
create policy "Users can view their own progression"
  on public.user_progression
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists user_progression_set_updated_at on public.user_progression;
create trigger user_progression_set_updated_at
before update on public.user_progression
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Level history (one row per level >= 2 a user has reached)
-- ---------------------------------------------------------------------------
create table if not exists public.user_level_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  level integer not null check (level >= 1),
  reached_at timestamptz not null default now(),
  seen_at timestamptz default null,
  constraint user_level_history_user_level_key unique (user_id, level)
);

comment on table public.user_level_history is
  'One row per level reached (level 1 is the starting level and is not recorded). seen_at NULL means the level-up has not been acknowledged yet.';

create index if not exists user_level_history_user_seen_idx
  on public.user_level_history (user_id, seen_at);

alter table public.user_level_history enable row level security;

-- Read-only for clients; writes happen only inside the SECURITY DEFINER RPCs.
revoke all on table public.user_level_history from anon;
revoke all on table public.user_level_history from authenticated;
grant select on table public.user_level_history to authenticated;

drop policy if exists "Users can view their own level history" on public.user_level_history;
create policy "Users can view their own level history"
  on public.user_level_history
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- sync_user_progression(): recompute level from earned achievements.
--
-- Transactional (single function call) and concurrency-safe: the per-user
-- user_progression row is locked FOR UPDATE, so concurrent syncs for the
-- same user serialize and cannot duplicate history. Levels never decrease:
-- if the computed level is below the persisted one (e.g. settings were made
-- harder), the persisted level and all history are preserved.
--
-- Returns jsonb {user_id, previous_level, current_level, total_exp,
-- newly_reached_levels, starting_exp_requirement, exp_increase_per_level}.
-- ---------------------------------------------------------------------------
create or replace function public.sync_user_progression()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_total_exp bigint;
  v_base integer;
  v_increase integer;
  v_previous_level integer;
  v_current_level integer;
  v_computed_level integer;
  v_target_level integer;
  v_level integer;
  v_increment bigint;
  v_next_level_total bigint;
  v_new_levels integer[] := '{}';
  v_inserted integer;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  select ps.starting_exp_requirement, ps.exp_increase_per_level
    into v_base, v_increase
    from public.progression_settings ps
   where ps.id = 'default';

  if v_base is null then
    raise exception 'Progression settings are not configured.';
  end if;

  -- Authoritative EXP: sum of rewards over this user's earned achievements.
  select coalesce(sum(a.exp_reward), 0)
    into v_total_exp
    from public.user_achievements ua
    join public.achievements a on a.id = ua.achievement_id
   where ua.user_id = v_user_id;

  -- Cumulative EXP for level N with the configured curve:
  --   (N-1)*base + increase*(N-1)*(N-2)/2
  -- Walk level increments (base, base+increase, base+2*increase, ...)
  -- until the next level's cumulative total exceeds the user's EXP.
  v_computed_level := 1;
  v_increment := v_base;
  v_next_level_total := v_base;
  while v_total_exp >= v_next_level_total loop
    v_computed_level := v_computed_level + 1;
    v_increment := v_increment + v_increase;
    v_next_level_total := v_next_level_total + v_increment;
  end loop;

  -- Create the progression row on first sync, then lock it so concurrent
  -- syncs for this user serialize on the row.
  insert into public.user_progression (user_id, current_level)
  values (v_user_id, 1)
  on conflict (user_id) do nothing;

  select up.current_level
    into v_previous_level
    from public.user_progression up
   where up.user_id = v_user_id
   for update;

  -- Levels never decrease and existing history is always preserved.
  v_target_level := greatest(v_computed_level, v_previous_level);

  if v_target_level > v_previous_level then
    for v_level in v_previous_level + 1 .. v_target_level loop
      insert into public.user_level_history (user_id, level)
      values (v_user_id, v_level)
      on conflict (user_id, level) do nothing;

      get diagnostics v_inserted = row_count;
      if v_inserted > 0 then
        v_new_levels := v_new_levels || v_level;
      end if;
    end loop;

    update public.user_progression up
       set current_level = v_target_level
     where up.user_id = v_user_id;

    v_current_level := v_target_level;
  else
    v_current_level := v_previous_level;
  end if;

  return jsonb_build_object(
    'user_id', v_user_id,
    'previous_level', v_previous_level,
    'current_level', v_current_level,
    'total_exp', v_total_exp,
    'newly_reached_levels', to_jsonb(v_new_levels),
    'starting_exp_requirement', v_base,
    'exp_increase_per_level', v_increase
  );
end;
$$;

comment on function public.sync_user_progression() is
  'Recomputes the authenticated user''s level from summed achievement EXP, records history for newly reached levels, and returns the progression state. Idempotent and concurrency-safe.';

revoke all on function public.sync_user_progression() from public;
revoke all on function public.sync_user_progression() from anon;
grant execute on function public.sync_user_progression() to authenticated;

-- ---------------------------------------------------------------------------
-- mark_user_level_seen(p_level): acknowledge one level-up notification.
-- The only client-reachable write to user_level_history, and it can only
-- set seen_at (once) on the caller's own record.
-- ---------------------------------------------------------------------------
create or replace function public.mark_user_level_seen(p_level integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_seen_at timestamptz;
  v_level integer;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  if p_level is null or p_level < 1 then
    raise exception 'A valid level is required.';
  end if;

  update public.user_level_history lh
     set seen_at = now()
   where lh.user_id = v_user_id
     and lh.level = p_level
     and lh.seen_at is null
  returning lh.seen_at, lh.level into v_seen_at, v_level;

  if v_seen_at is not null then
    return jsonb_build_object(
      'level', v_level,
      'seen_at', v_seen_at,
      'marked', true
    );
  end if;

  -- Either already acknowledged, or the level was never reached.
  select lh.seen_at, lh.level
    into v_seen_at, v_level
    from public.user_level_history lh
   where lh.user_id = v_user_id
     and lh.level = p_level;

  if v_level is null then
    raise exception 'Level not reached.';
  end if;

  return jsonb_build_object(
    'level', v_level,
    'seen_at', v_seen_at,
    'marked', false
  );
end;
$$;

comment on function public.mark_user_level_seen(integer) is
  'Marks one of the authenticated user''s level-up history records as seen. Returns {level, seen_at, marked}.';

revoke all on function public.mark_user_level_seen(integer) from public;
revoke all on function public.mark_user_level_seen(integer) from anon;
grant execute on function public.mark_user_level_seen(integer) to authenticated;
