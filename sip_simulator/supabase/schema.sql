-- Run this in the Supabase SQL editor.

create table if not exists simulations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  label text,
  monthly_investment numeric not null,
  annual_rate_pct numeric not null,
  tenure_years int not null,
  pause_start_month int not null,
  pause_months int not null,
  final_gap numeric not null,
  payload jsonb not null
);

create index if not exists simulations_created_at_idx
  on simulations (created_at desc);

-- Row Level Security: locked down by default. The backend talks to
-- Supabase with the service-role key, which bypasses RLS, so the API
-- keeps working. If you later let the frontend hit Supabase directly
-- with the anon key, add policies here (e.g. per-user rows keyed by
-- auth.uid()).
alter table simulations enable row level security;
