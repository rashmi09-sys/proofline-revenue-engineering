-- One row per visitor holds that visitor's workspace document.
-- Only the server (service role key) reads or writes it, always filtered to the caller's own row.
create table if not exists public.reveng_state (
  id text primary key,
  doc jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists reveng_state_updated_at on public.reveng_state (updated_at);
alter table public.reveng_state enable row level security;
-- No policies on purpose: the anon and authenticated roles get no access at all.

-- Optional housekeeping, run by hand or on a schedule:
-- delete from public.reveng_state where updated_at < now() - interval '60 days';
