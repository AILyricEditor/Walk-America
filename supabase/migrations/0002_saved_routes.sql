-- Walk Across America - saved walking routes.
--
-- Run this in the Supabase SQL Editor (or via a linked Supabase CLI).
-- It is written to be safe to re-run.
--
-- Ownership: user_id defaults to auth.uid(), so the client never supplies an
-- owner id. RLS still checks every row against auth.uid().

create table if not exists public.saved_routes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  start_location jsonb not null check (jsonb_typeof(start_location) = 'object'),
  destination jsonb not null check (jsonb_typeof(destination) = 'object'),
  waypoints jsonb not null default '[]'::jsonb check (jsonb_typeof(waypoints) = 'array'),
  route_geometry jsonb not null check (jsonb_typeof(route_geometry) = 'object'),
  distance_meters double precision not null check (distance_meters >= 0),
  duration_seconds double precision not null check (duration_seconds >= 0),
  directions jsonb not null default '[]'::jsonb check (jsonb_typeof(directions) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists saved_routes_user_id_updated_at_idx
  on public.saved_routes (user_id, updated_at desc);

alter table public.saved_routes enable row level security;

-- Authenticated users only; RLS still gates every row.
revoke all on table public.saved_routes from anon;
grant select, insert, update, delete on table public.saved_routes to authenticated;

drop policy if exists "Users can view their own saved routes" on public.saved_routes;
create policy "Users can view their own saved routes"
  on public.saved_routes
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own saved routes" on public.saved_routes;
create policy "Users can insert their own saved routes"
  on public.saved_routes
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own saved routes" on public.saved_routes;
create policy "Users can update their own saved routes"
  on public.saved_routes
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own saved routes" on public.saved_routes;
create policy "Users can delete their own saved routes"
  on public.saved_routes
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists saved_routes_set_updated_at on public.saved_routes;
create trigger saved_routes_set_updated_at
before update on public.saved_routes
for each row execute function public.set_updated_at();
