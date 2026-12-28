-- 0014_profile_stride_length.sql
-- Stores the user's stride length (meters) used to estimate walking distance
-- from Health Connect step counts. Default is 0.75m (average adult stride).

alter table public.profiles
  add column if not exists stride_length_meters numeric(4,2) not null default 0.75;

alter table public.profiles
  drop constraint if exists profiles_stride_length_meters_check;

alter table public.profiles
  add constraint profiles_stride_length_meters_check
  check (stride_length_meters >= 0.30 and stride_length_meters <= 1.50);

comment on column public.profiles.stride_length_meters is
  'User stride length in meters for step-to-distance estimates. Default 0.75.';
