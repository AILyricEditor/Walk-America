-- Walk Across America - profile personalization and onboarding state.
--
-- Run in the Supabase SQL Editor (or via a linked Supabase CLI).
-- Written to be safe to re-run.
--
-- The existing public.profiles table stays the single profile store. These
-- columns let first-time onboarding resume and let the app check persisted
-- completion instead of trusting local state.

alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists bio text,
  add column if not exists onboarding_step integer not null default 0,
  add column if not exists onboarding_completed_at timestamptz;

alter table public.profiles
  drop constraint if exists profiles_onboarding_step_check;

alter table public.profiles
  add constraint profiles_onboarding_step_check
  check (onboarding_step between 0 and 4);

alter table public.profiles
  drop constraint if exists profiles_bio_length_check;

alter table public.profiles
  add constraint profiles_bio_length_check
  check (bio is null or char_length(bio) <= 160);

comment on column public.profiles.avatar_url is
  'Avatar preset value (preset:<id>) or an https image URL.';

comment on column public.profiles.onboarding_step is
  'Last onboarding step shown (1-4); 0 means not started.';

comment on column public.profiles.onboarding_completed_at is
  'Set once the user finishes first-time onboarding. Null means incomplete.';
