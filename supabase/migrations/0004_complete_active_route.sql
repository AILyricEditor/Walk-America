-- Walk Across America - atomic completion for an active journey.
--
-- Run this in the Supabase SQL Editor (or via a linked Supabase CLI).
-- It is written to be safe to re-run.
--
-- Completion is a single conditional UPDATE, so:
--   - only the owner can complete the journey (RLS + user_id check),
--   - only an active journey can be completed,
--   - two devices racing can update at most one row.
-- The function returns the completed row, or null when nothing was updated.

create or replace function public.complete_active_route(
  p_active_route_id uuid,
  p_final_distance_meters double precision default null
)
returns public.active_routes
language plpgsql
security invoker
set search_path = ''
as $$
declare
  updated public.active_routes;
begin
  update public.active_routes
  set status = 'completed',
      completed_at = now(),
      final_distance_meters = coalesce(
        p_final_distance_meters,
        final_distance_meters
      )
  where id = p_active_route_id
    and user_id = (select auth.uid())
    and status = 'active'
  returning * into updated;

  return updated;
end;
$$;

revoke all on function public.complete_active_route(uuid, double precision)
  from public, anon;
grant execute on function public.complete_active_route(uuid, double precision)
  to authenticated;
