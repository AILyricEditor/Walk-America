-- widen trigger types for achievement creator
alter table public.achievements drop constraint if exists achievements_trigger_type_check;
alter table public.achievements drop constraint if exists achievements_trigger_shape;

alter table public.achievements
  add constraint achievements_trigger_type_check
  check (trigger_type in (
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
  ));

alter table public.achievements
  add constraint achievements_trigger_shape check (
    (trigger_type = 'reach_landmark' and landmark_id is not null and trigger_amount is null)
    or (trigger_type in ('reach_any_landmark', 'complete_route') and landmark_id is null and trigger_amount is null)
    or (trigger_type in (
      'reach_landmarks_count','reach_unique_landmarks_count','visit_states_count',
      'steps_reached','mileage_reached','daily_miles','daily_steps','weekly_miles','monthly_miles','route_percent',
      'streak_days','total_walk_days','days_in_week','days_in_month',
      'goal_met','goals_completed','achievements_earned','earn_exp','routes_completed'
    ) and landmark_id is null and trigger_amount is not null and trigger_amount > 0)
  );
