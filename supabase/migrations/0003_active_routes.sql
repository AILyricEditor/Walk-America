
-- Walk Across America - active route journeys.
--
-- Run in Supabase SQL Editor.
-- Designed to be safe to re-run.
--
-- Step counts and live progress are NEVER stored in Supabase.
-- Health Connect remains the source of truth.
--
-- route_snapshot preserves the original journey information.
-- saved_route_id is provenance only.
--
-- final_distance_meters and final_percentage are historical
-- snapshots written when a journey finishes.

create table if not exists public.active_routes (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,

  saved_route_id uuid
    references public.saved_routes (id) on delete set null,

  started_at timestamptz not null default now(),

  status text not null default 'active',

  completed_at timestamptz,

  final_distance_meters double precision,

  final_percentage double precision,

  route_snapshot jsonb not null,

  created_at timestamptz not null default now(),

  constraint active_routes_status_check
    check (status in ('active', 'completed', 'abandoned')),

  constraint active_routes_snapshot_check
    check (
      jsonb_typeof(route_snapshot) = 'object'
      and jsonb_typeof(route_snapshot -> 'name') = 'string'
      and length(trim(route_snapshot ->> 'name')) > 0
      and route_snapshot ? 'route_geometry'
      and route_snapshot -> 'route_geometry' <> 'null'::jsonb
      and jsonb_typeof(route_snapshot -> 'distance_meters') = 'number'
      and (route_snapshot ->> 'distance_meters')::double precision >= 0
    ),

  constraint active_routes_final_distance_check
    check (
      final_distance_meters is null
      or final_distance_meters >= 0
    ),

  constraint active_routes_final_percentage_check
    check (
      final_percentage is null
      or final_percentage between 0 and 100
    ),

  constraint active_routes_active_state_check
    check (
      status <> 'active'
      or (
        completed_at is null
        and final_distance_meters is null
        and final_percentage is null
      )
    ),

  constraint active_routes_finished_state_check
    check (
      status = 'active'
      or completed_at is not null
    )
);

-- Support existing installations of the original migration.

alter table public.active_routes
  add column if not exists final_percentage double precision;

-- Ensure validation exists when upgrading an existing table.

alter table public.active_routes
  drop constraint if exists active_routes_final_percentage_check;

alter table public.active_routes
  add constraint active_routes_final_percentage_check
  check (
    final_percentage is null
    or final_percentage between 0 and 100
  );

-- One active journey per saved route per user.

create unique index if not exists
  active_routes_one_active_per_saved_route_idx
on public.active_routes (user_id, saved_route_id)
where status = 'active'
  and saved_route_id is not null;

-- Current Routes and per-status lookups.

create index if not exists
  active_routes_user_status_started_idx
on public.active_routes (user_id, status, started_at desc);

-- Finished Routes.

create index if not exists
  active_routes_user_finished_idx
on public.active_routes (user_id, completed_at desc)
where status in ('completed', 'abandoned');

-- Saved route relationship.

create index if not exists
  active_routes_saved_route_id_idx
on public.active_routes (saved_route_id);

-- Enable Row Level Security.

alter table public.active_routes enable row level security;

revoke all on table public.active_routes from anon;

grant select, insert, update, delete
on table public.active_routes to authenticated;

-- RLS policies.

drop policy if exists
  "Users can view their own journeys"
on public.active_routes;

create policy "Users can view their own journeys"
on public.active_routes
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists
  "Users can insert their own journeys"
on public.active_routes;

create policy "Users can insert their own journeys"
on public.active_routes
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists
  "Users can update their own journeys"
on public.active_routes;

create policy "Users can update their own journeys"
on public.active_routes
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists
  "Users can delete their own journeys"
on public.active_routes;

create policy "Users can delete their own journeys"
on public.active_routes
for delete
to authenticated
using ((select auth.uid()) = user_id);

-- Protect immutable journey information.
-- Route snapshot, owner, and start timestamp cannot be changed
-- after a journey is created.

create or replace function public.protect_active_route_snapshot()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'Journey ownership cannot be changed.';
  end if;

  if new.started_at is distinct from old.started_at then
    raise exception 'Journey start date cannot be changed.';
  end if;

  if new.route_snapshot is distinct from old.route_snapshot then
    raise exception 'Journey route snapshot cannot be changed.';
  end if;

  return new;
end;
$$;

drop trigger if exists
  protect_active_route_snapshot_trigger
on public.active_routes;

create trigger protect_active_route_snapshot_trigger
before update on public.active_routes
for each row
execute function public.protect_active_route_snapshot();
