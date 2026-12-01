-- One row holds the whole workspace document. Only the server (service role) reads or writes it.
create table if not exists public.reveng_state (
  id text primary key,
  doc jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.reveng_state enable row level security;
-- No policies on purpose: the anon and authenticated roles get no access.
