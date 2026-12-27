-- Walk Across America - administrator status.
--
-- Run in the Supabase SQL Editor (or via a linked Supabase CLI).
-- Written to be safe to re-run.
--
-- Admin rows are managed manually from the Supabase dashboard (or with the
-- service role). Signed-in users may only read their own row; there are no
-- insert/update/delete policies and no write grants for anon/authenticated, so
-- the client cannot grant itself admin access.

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.admins is
  'Manually managed administrators. Clients can only read their own row.';

alter table public.admins enable row level security;

-- Authenticated users only; RLS still gates every row.
revoke all on table public.admins from anon;
revoke all on table public.admins from authenticated;
grant select on table public.admins to authenticated;

drop policy if exists "Users can view their own admin status" on public.admins;
create policy "Users can view their own admin status"
  on public.admins
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
