
-- Walk Across America - rename a journey.
--
-- Run in Supabase SQL Editor.
-- Designed to be safe to re-run.
--
-- route_snapshot stays immutable (the trigger in 0003 protects it): the
-- user-editable display name lives in its own column. Rows without a name
-- keep showing the snapshot name, so this migration changes nothing until
-- a journey is renamed.

alter table public.active_routes
  add column if not exists name text;

alter table public.active_routes
  drop constraint if exists active_routes_name_check;

alter table public.active_routes
  add constraint active_routes_name_check
  check (
    name is null
    or (
      length(trim(name)) > 0
      and length(name) <= 120
    )
  );

-- Keep a saved route and its active journey names in sync.
--
-- route_snapshot stays immutable: only active_routes.name is written. The
-- pg_trigger_depth() guard stops the two triggers from bouncing the same
-- rename back and forth (the nested update runs at depth 2 and returns).

create or replace function public.sync_active_route_name_from_saved()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  update public.active_routes
     set name = new.name
   where saved_route_id = new.id
     and status = 'active'
     and name is distinct from new.name;

  return new;
end;
$$;

drop trigger if exists saved_routes_sync_active_route_name
on public.saved_routes;

create trigger saved_routes_sync_active_route_name
after update of name on public.saved_routes
for each row
when (new.name is distinct from old.name)
execute function public.sync_active_route_name_from_saved();

create or replace function public.sync_saved_route_name_from_active()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.status <> 'active' or new.saved_route_id is null then
    return new;
  end if;

  update public.saved_routes
     set name = new.name
   where id = new.saved_route_id
     and name is distinct from new.name;

  return new;
end;
$$;

drop trigger if exists active_routes_sync_saved_route_name
on public.active_routes;

create trigger active_routes_sync_saved_route_name
after update of name on public.active_routes
for each row
when (new.name is not null and new.name is distinct from old.name)
execute function public.sync_saved_route_name_from_active();
