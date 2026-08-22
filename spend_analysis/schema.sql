-- Run in the Supabase SQL editor (Project -> SQL Editor -> New query)

create table statements (
  id uuid primary key,
  user_id uuid,
  uploaded_at timestamptz default now(),
  months_covered int,
  true_monthly_surplus numeric
);

create table transactions (
  id bigint generated always as identity primary key,
  statement_id uuid references statements(id) on delete cascade,
  date date not null,
  description text,
  amount numeric not null,
  direction text check (direction in ('debit', 'credit')),
  is_recurring boolean default false
);

create table goals (
  id bigint generated always as identity primary key,
  statement_id uuid references statements(id) on delete cascade,
  user_id uuid,
  name text,
  target_amount numeric,
  suggested_monthly_allocation numeric,
  months_to_goal numeric,
  created_at timestamptz default now()
);

-- No table stores the raw uploaded file — only what's parsed out of it.
