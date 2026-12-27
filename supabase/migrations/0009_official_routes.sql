-- Walk Across America - official routes (Admin Import Map, Phase 1).
--
-- Run manually in the Supabase SQL Editor. Safe to re-run.
--
-- Official routes are shared route data published by administrators. They
-- are intentionally separate from personal tables (saved_routes,
-- active_routes): no user_id, no personal progress. Creation/mutation is
-- restricted to administrators (rows in public.admins); reads are available
-- to signed-in users so the app can offer official routes later.
--
-- Saving goes through create_official_route(), a SECURITY DEFINER function
-- that verifies administrator status and inserts the route and its
-- landmarks in a single transaction (all-or-nothing).

create table if not exists public.official_routes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 5000),
  geometry jsonb not null check (jsonb_typeof(geometry) = 'object'),
  bounds jsonb check (bounds is null or jsonb_typeof(bounds) = 'array'),
  distance_meters double precision not null check (distance_meters > 0),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.official_route_landmarks (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.official_routes (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 5000),
  longitude double precision not null check (longitude between -180 and 180),
  latitude double precision not null check (latitude between -90 and 90),
  -- Position along the route (not straight-line distance from the start).
  distance_meters double precision not null check (distance_meters >= 0),
  percent double precision not null check (percent between 0 and 100),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists official_route_landmarks_route_idx
  on public.official_route_landmarks (route_id, distance_meters);

alter table public.official_routes enable row level security;
alter table public.official_route_landmarks enable row level security;

revoke all on table public.official_routes from anon;
revoke all on table public.official_route_landmarks from anon;
grant select on table public.official_routes to authenticated;
grant select on table public.official_route_landmarks to authenticated;

-- Direct table writes are denied: only create_official_route() (below) may
-- insert, after checking administrator status. No insert/update/delete
-- grants or policies for authenticated, so RLS blocks direct writes.

drop policy if exists "Signed-in users can view official routes" on public.official_routes;
create policy "Signed-in users can view official routes"
  on public.official_routes
  for select
  to authenticated
  using (true);

drop policy if exists "Signed-in users can view official route landmarks" on public.official_route_landmarks;
create policy "Signed-in users can view official route landmarks"
  on public.official_route_landmarks
  for select
  to authenticated
  using (true);

drop trigger if exists official_routes_set_updated_at on public.official_routes;
create trigger official_routes_set_updated_at
before update on public.official_routes
for each row execute function public.set_updated_at();

-- Transactional creation: route + landmarks in one atomic operation.
-- p_achievements is accepted (and ignored) now so Phase 2 can extend this
-- same function without changing the client call shape.
create or replace function public.create_official_route(
  p_title text,
  p_description text,
  p_geometry jsonb,
  p_bounds jsonb,
  p_distance_meters double precision,
  p_landmarks jsonb,
  p_achievements jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_route_id uuid;
  v_landmark jsonb;
  v_order integer := 0;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Only administrators can add official routes.';
  end if;

  if coalesce(trim(p_title), '') = '' then
    raise exception 'A route title is required.';
  end if;

  if p_geometry is null or jsonb_typeof(p_geometry) <> 'object' then
    raise exception 'Route geometry is required.';
  end if;

  if p_distance_meters is null or p_distance_meters <= 0 then
    raise exception 'Route distance must be greater than zero.';
  end if;

  insert into public.official_routes (title, description, geometry, bounds, distance_meters, created_by)
  values (
    trim(p_title),
    coalesce(p_description, ''),
    p_geometry,
    p_bounds,
    p_distance_meters,
    auth.uid()
  )
  returning id into v_route_id;

  if p_landmarks is not null and jsonb_typeof(p_landmarks) = 'array' then
    for v_landmark in select value from jsonb_array_elements(p_landmarks)
    loop
      v_order := v_order + 1;
      insert into public.official_route_landmarks (
        route_id, name, description, longitude, latitude,
        distance_meters, percent, sort_order
      ) values (
        v_route_id,
        coalesce(nullif(trim(v_landmark ->> 'name'), ''), 'Untitled landmark'),
        coalesce(v_landmark ->> 'description', ''),
        (v_landmark ->> 'longitude')::double precision,
        (v_landmark ->> 'latitude')::double precision,
        coalesce((v_landmark ->> 'distance_meters')::double precision, 0),
        coalesce((v_landmark ->> 'percent')::double precision, 0),
        v_order
      );
    end loop;
  end if;

  return v_route_id;
end;
$$;

revoke all on function public.create_official_route(text, text, jsonb, jsonb, double precision, jsonb, jsonb) from public;
grant execute on function public.create_official_route(text, text, jsonb, jsonb, double precision, jsonb, jsonb) to authenticated;
