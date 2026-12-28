-- Walk Across America - persisted active-route progress snapshots.
--
-- Run in Supabase SQL Editor.
-- Safe to re-run.
--
-- Health Connect remains the source of truth for steps. This stores only a
-- last-known aggregate snapshot (replacement, never additive) so progress can
-- be shown after permission revocation/reinstall or on another device.
-- Never store raw Health Connect records.

alter table public.active_routes
  add column if not exists progress_steps_total bigint;

alter table public.active_routes
  add column if not exists progress_distance_meters_total double precision;

alter table public.active_routes
  add column if not exists progress_synced_at timestamptz;

alter table public.active_routes
  drop constraint if exists active_routes_progress_steps_total_check;
alter table public.active_routes
  add constraint active_routes_progress_steps_total_check
  check (progress_steps_total is null or progress_steps_total >= 0);

alter table public.active_routes
  drop constraint if exists active_routes_progress_distance_meters_total_check;
alter table public.active_routes
  add constraint active_routes_progress_distance_meters_total_check
  check (
    progress_distance_meters_total is null
    or progress_distance_meters_total >= 0
  );

alter table public.active_routes
  drop constraint if exists active_routes_progress_synced_at_check;
alter table public.active_routes
  add constraint active_routes_progress_synced_at_check
  check (
    (
      progress_steps_total is null
      and progress_distance_meters_total is null
      and progress_synced_at is null
    )
    or (
      progress_steps_total is not null
      and progress_distance_meters_total is not null
      and progress_synced_at is not null
    )
  );

comment on column public.active_routes.progress_steps_total is
  'Last known Health Connect aggregate step total for this journey (replacement snapshot).';
comment on column public.active_routes.progress_distance_meters_total is
  'Last known distance meters for this journey snapshot (replacement snapshot).';
comment on column public.active_routes.progress_synced_at is
  'Client timestamp when the progress snapshot was successfully read from Health Connect.';

-- Narrow RPC: only the owner can replace an active journey's progress snapshot,
-- and only when the incoming sync timestamp is newer than the stored one.
create or replace function public.sync_active_route_progress(
  p_active_route_id uuid,
  p_steps_total bigint,
  p_distance_meters_total double precision,
  p_synced_at timestamptz
)
returns public.active_routes
language plpgsql
security invoker
set search_path = ''
as $$
declare
  updated public.active_routes;
begin
  if p_steps_total is null or p_steps_total < 0 then
    raise exception 'steps_total must be a non-negative integer';
  end if;

  if p_distance_meters_total is null or p_distance_meters_total < 0 then
    raise exception 'distance_meters_total must be a non-negative number';
  end if;

  if p_synced_at is null then
    raise exception 'synced_at is required';
  end if;

  update public.active_routes
  set progress_steps_total = p_steps_total,
      progress_distance_meters_total = p_distance_meters_total,
      progress_synced_at = p_synced_at
  where id = p_active_route_id
    and user_id = (select auth.uid())
    and status = 'active'
    and (
      progress_synced_at is null
      or p_synced_at > progress_synced_at
    )
  returning * into updated;

  return updated;
end;
$$;

revoke all on function public.sync_active_route_progress(uuid, bigint, double precision, timestamptz)
  from public, anon;
grant execute on function public.sync_active_route_progress(uuid, bigint, double precision, timestamptz)
  to authenticated;
