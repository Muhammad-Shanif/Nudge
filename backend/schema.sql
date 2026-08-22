-- Run this once in the Supabase SQL editor. That's the whole database.
-- No auth, no RLS gymnastics, no user table. Runs are anonymous.
-- Deliberately stores NO name and NO identifier: there is nothing here to leak,
-- which is a line worth saying out loud in the pitch.

create table if not exists runs (
  id                       uuid primary key default gen_random_uuid(),
  created_at               timestamptz not null default now(),

  age                      int,
  portfolio_value          bigint,

  stated_score             int  not null,
  stated_band              text not null,
  revealed_score           int  not null,
  revealed_band            text not null,
  gap_delta                int  not null,
  direction                text not null,          -- overstated | calibrated | understated

  first_action_at_drawdown numeric,                -- null = never sold
  exited_at                int,                    -- day index of first sell
  reentered                boolean not null default false,
  survived_to_end          boolean not null default false,

  synthetic                boolean not null default false
);

create index if not exists runs_stated_band_idx on runs (stated_band);
create index if not exists runs_created_at_idx  on runs (created_at desc);

-- Anonymous inserts are allowed; the backend uses the service key anyway.
alter table runs enable row level security;

drop policy if exists runs_insert_anon on runs;
create policy runs_insert_anon on runs for insert to anon with check (true);

drop policy if exists runs_select_anon on runs;
create policy runs_select_anon on runs for select to anon using (true);
