-- Walk Across America - secure achievement awarding (Phase 3).
--
-- Run manually in the Supabase SQL Editor. Safe to re-run.
--
-- Awards an achievement definition to the currently authenticated user.
-- Ownership is stored in public.user_achievements (Phase 1). This function is
-- the intended write path because direct client inserts are denied by RLS.
--
-- Prerequisites:
-- - supabase/migrations/0010_achievements.sql (public.achievements)
-- - supabase/migrations/0011_user_achievements.sql (public.user_achievements)

create or replace function public.award_achievement(p_achievement_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_earned_at timestamptz;
  v_awarded boolean := false;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  if p_achievement_id is null then
    raise exception 'An achievement id is required.';
  end if;

  -- Insert only when the achievement exists. ON CONFLICT makes the award
  -- idempotent and preserves the original earned_at on repeated calls.
  insert into public.user_achievements as ua (user_id, achievement_id)
  select v_user_id, a.id
    from public.achievements a
   where a.id = p_achievement_id
  on conflict (user_id, achievement_id) do nothing
  returning ua.earned_at into v_earned_at;

  if v_earned_at is not null then
    v_awarded := true;
  else
    -- No row inserted: either already owned, or the achievement does not exist.
    select ua.earned_at
      into v_earned_at
      from public.user_achievements ua
     where ua.user_id = v_user_id
       and ua.achievement_id = p_achievement_id;

    if v_earned_at is null then
      raise exception 'Achievement not found.';
    end if;
  end if;

  return jsonb_build_object(
    'achievement_id', p_achievement_id,
    'earned_at', v_earned_at,
    'awarded', v_awarded
  );
end;
$$;

comment on function public.award_achievement(uuid) is
  'Idempotently awards an achievement to auth.uid(). Returns {achievement_id, earned_at, awarded}.';

revoke all on function public.award_achievement(uuid) from public;
revoke all on function public.award_achievement(uuid) from anon;
grant execute on function public.award_achievement(uuid) to authenticated;
