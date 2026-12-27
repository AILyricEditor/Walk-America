-- Walk Across America - achievement definitions (Admin Achievement Creator, Phase 2).
--
-- *** Run supabase/migrations/0009_official_routes.sql FIRST if you have not
-- *** already, then run this file manually in the Supabase SQL Editor.
-- Safe to re-run.
--
-- Scope: definitions only. No unlocking, EXP distribution, or user progress
-- tables here (later phase). Definitions are reusable across routes;
-- official_route_achievements associates them with routes (and optionally a
-- landmark on that route). Artwork lives in the public-read
-- 'achievement-artwork' storage bucket; only administrators may write.

-- ---------------------------------------------------------------------------
-- Prerequisite safety net (no-op if 0009 already ran)
-- ---------------------------------------------------------------------------
create table if not exists public.official_route_landmarks (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.official_routes (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 5000),
  longitude double precision not null check (longitude between -180 and 180),
  latitude double precision not null check (latitude between -90 and 90),
  distance_meters double precision not null check (distance_meters >= 0),
  percent double precision not null check (percent between 0 and 100),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Achievement definitions (the reusable catalog)
-- ---------------------------------------------------------------------------
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text not null check (char_length(trim(description)) between 1 and 1000),
  -- Storage path in the 'achievement-artwork' bucket (not a signed URL).
  image_path text check (image_path is null or char_length(trim(image_path)) > 0),
  exp_reward integer not null check (exp_reward >= 0),
  trigger_type text not null check (trigger_type in (
    'reach_landmark',
    'steps_reached',
    'mileage_reached',
    'achievements_earned',
    'goal_met'
  )),
  -- Steps/miles/count/times. Null for reach_landmark.
  trigger_amount numeric check (trigger_amount is null or trigger_amount > 0),
  -- Persisted landmark for reach_landmark definitions. Null otherwise.
  landmark_id uuid references public.official_route_landmarks (id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Invalid trigger configurations are rejected by the database itself.
  constraint achievements_trigger_shape check (
    (trigger_type = 'reach_landmark'
      and landmark_id is not null
      and trigger_amount is null)
    or (trigger_type in ('steps_reached', 'achievements_earned', 'goal_met')
      and landmark_id is null
      and trigger_amount is not null
      and trigger_amount = floor(trigger_amount))
    or (trigger_type = 'mileage_reached'
      and landmark_id is null
      and trigger_amount is not null)
  )
);

create index if not exists achievements_created_at_idx
  on public.achievements (created_at desc);

alter table public.achievements enable row level security;

revoke all on table public.achievements from anon;
grant select, insert, update, delete on table public.achievements to authenticated;

drop policy if exists "Signed-in users can view achievements" on public.achievements;
create policy "Signed-in users can view achievements"
  on public.achievements
  for select
  to authenticated
  using (true);

drop policy if exists "Admins can create achievements" on public.achievements;
create policy "Admins can create achievements"
  on public.achievements
  for insert
  to authenticated
  with check (exists (
    select 1 from public.admins where admins.user_id = (select auth.uid())
  ));

drop policy if exists "Admins can update achievements" on public.achievements;
create policy "Admins can update achievements"
  on public.achievements
  for update
  to authenticated
  using (exists (
    select 1 from public.admins where admins.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.admins where admins.user_id = (select auth.uid())
  ));

drop policy if exists "Admins can delete achievements" on public.achievements;
create policy "Admins can delete achievements"
  on public.achievements
  for delete
  to authenticated
  using (exists (
    select 1 from public.admins where admins.user_id = (select auth.uid())
  ));

drop trigger if exists achievements_set_updated_at on public.achievements;
create trigger achievements_set_updated_at
before update on public.achievements
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Route <-> achievement associations
-- ---------------------------------------------------------------------------
create table if not exists public.official_route_achievements (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.official_routes (id) on delete cascade,
  achievement_id uuid not null references public.achievements (id) on delete cascade,
  -- Landmark context on this route (the landmark the admin attached it to).
  -- Null for route-level associations.
  landmark_id uuid references public.official_route_landmarks (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists official_route_achievements_route_idx
  on public.official_route_achievements (route_id);
create index if not exists official_route_achievements_achievement_idx
  on public.official_route_achievements (achievement_id);

alter table public.official_route_achievements enable row level security;

revoke all on table public.official_route_achievements from anon;
-- Associations are written only by create_official_route() below.
grant select on table public.official_route_achievements to authenticated;

drop policy if exists "Signed-in users can view route achievements" on public.official_route_achievements;
create policy "Signed-in users can view route achievements"
  on public.official_route_achievements
  for select
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- Artwork storage bucket (same convention as avatars in 0006)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('achievement-artwork', 'achievement-artwork', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "Achievement artwork is publicly readable" on storage.objects;
create policy "Achievement artwork is publicly readable"
  on storage.objects
  for select
  to public
  using (bucket_id = 'achievement-artwork');

drop policy if exists "Admins can upload achievement artwork" on storage.objects;
create policy "Admins can upload achievement artwork"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'achievement-artwork'
    and exists (
      select 1 from public.admins where admins.user_id = (select auth.uid())
    )
  );

drop policy if exists "Admins can update achievement artwork" on storage.objects;
create policy "Admins can update achievement artwork"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'achievement-artwork'
    and exists (
      select 1 from public.admins where admins.user_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'achievement-artwork'
    and exists (
      select 1 from public.admins where admins.user_id = (select auth.uid())
    )
  );

drop policy if exists "Admins can delete achievement artwork" on storage.objects;
create policy "Admins can delete achievement artwork"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'achievement-artwork'
    and exists (
      select 1 from public.admins where admins.user_id = (select auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- Transactional route creation, extended with achievements.
-- Same name/signature as 0009 so existing callers are unchanged.
--
-- p_landmarks items may carry draft_id: the temporary draft landmark id.
-- p_achievements items:
--   achievement_id  null -> create a new definition from this item;
--                   set  -> associate that catalog definition, never copy it.
--   landmark_draft_id / landmark_id: for reach_landmark items, the draft
--                   landmark id is resolved to the landmark row inserted
--                   above in this same transaction.
-- ---------------------------------------------------------------------------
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
  v_achievement jsonb;
  v_order integer := 0;
  v_draft_ids text[] := '{}';
  v_new_ids uuid[] := '{}';
  v_pos integer;
  v_landmark_id uuid;
  v_achievement_id uuid;
  v_new_landmark_id uuid;
  v_trigger text;
  v_amount numeric;
  v_uuid_pattern text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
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
      )
      returning id into v_new_landmark_id;

      if nullif(trim(v_landmark ->> 'draft_id'), '') is not null then
        v_draft_ids := v_draft_ids || trim(v_landmark ->> 'draft_id');
        v_new_ids := v_new_ids || v_new_landmark_id;
      end if;
    end loop;
  end if;

  if p_achievements is not null and jsonb_typeof(p_achievements) = 'array' then
    for v_achievement in select value from jsonb_array_elements(p_achievements)
    loop
      v_trigger := v_achievement ->> 'trigger_type';
      v_amount := nullif(v_achievement ->> 'trigger_amount', '')::numeric;

      -- Resolve the target landmark: draft id first, then persisted id.
      v_landmark_id := null;
      if nullif(trim(v_achievement ->> 'landmark_draft_id'), '') is not null then
        v_pos := array_position(v_draft_ids, trim(v_achievement ->> 'landmark_draft_id'));
        if v_pos is not null then
          v_landmark_id := v_new_ids[v_pos];
        end if;
      end if;
      if v_landmark_id is null
         and nullif(trim(v_achievement ->> 'landmark_id'), '') is not null then
        if trim(v_achievement ->> 'landmark_id') ~ v_uuid_pattern then
          v_landmark_id := trim(v_achievement ->> 'landmark_id')::uuid;
        elsif v_trigger = 'reach_landmark' then
          raise exception 'An achievement references a landmark that is not part of this route.';
        end if;
      end if;

      if nullif(trim(v_achievement ->> 'achievement_id'), '') is not null then
        -- Existing catalog definition: associate only, never duplicate.
        v_achievement_id := trim(v_achievement ->> 'achievement_id')::uuid;
        if not exists (select 1 from public.achievements where id = v_achievement_id) then
          raise exception 'An associated achievement no longer exists.';
        end if;
      else
        -- New definitions must fully specify their trigger. (Existing
        -- catalog definitions keep their own landmark/amount, so a
        -- route-level association needs no resolved landmark here.)
        if v_trigger = 'reach_landmark' and v_landmark_id is null then
          raise exception 'A reach-landmark achievement needs a landmark on this route.';
        end if;
        if coalesce(trim(v_achievement ->> 'name'), '') = '' then
          raise exception 'An achievement name is required.';
        end if;
        if coalesce((v_achievement ->> 'exp_reward')::integer, -1) < 0 then
          raise exception 'Achievement EXP reward must be zero or more.';
        end if;

        insert into public.achievements (
          name, description, image_path, exp_reward,
          trigger_type, trigger_amount, landmark_id, created_by
        ) values (
          trim(v_achievement ->> 'name'),
          coalesce(nullif(trim(v_achievement ->> 'description'), ''), ''),
          nullif(trim(v_achievement ->> 'image_path'), ''),
          (v_achievement ->> 'exp_reward')::integer,
          v_trigger,
          case when v_trigger = 'reach_landmark' then null else v_amount end,
          case when v_trigger = 'reach_landmark' then v_landmark_id else null end,
          auth.uid()
        )
        returning id into v_achievement_id;
      end if;

      insert into public.official_route_achievements (
        route_id, achievement_id, landmark_id
      )
      select v_route_id, v_achievement_id, v_landmark_id
      where not exists (
        select 1 from public.official_route_achievements
        where route_id = v_route_id
          and achievement_id = v_achievement_id
          and landmark_id is not distinct from v_landmark_id
      );
    end loop;
  end if;

  return v_route_id;
end;
$$;

revoke all on function public.create_official_route(text, text, jsonb, jsonb, double precision, jsonb, jsonb) from public;
grant execute on function public.create_official_route(text, text, jsonb, jsonb, double precision, jsonb, jsonb) to authenticated;
