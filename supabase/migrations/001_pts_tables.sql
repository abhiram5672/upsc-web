-- ============================================================
-- Migration 001: PTS Tables, Columns, and RLS Policies
-- File: supabase/migrations/001_pts_tables.sql
-- ============================================================

-- 1. Add time_zone to profiles if not present
alter table public.profiles
  add column if not exists time_zone text not null default 'Asia/Kolkata';

-- 2. Add pts_revision_gaps to settings if not present
alter table public.settings
  add column if not exists pts_revision_gaps int[] not null default '{1,2,4,7}';

-- 3. Create pts_tests table
create table if not exists public.pts_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  test_no text not null,
  title text not null,
  type text not null check (
    type in (
      'PTS test', 'CSAT test', 'Revision (ART)', 'Comprehensive test', 'Mock test', 'Own test',
      'PTS', 'CSAT', 'ART', 'COMP', 'MOCK', 'OWN'
    )
  ),
  test_date date,
  start_time timestamptz,
  end_time timestamptz,
  covers text[] default '{}',
  notes text default '',
  score numeric,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pts_tests_user_id_id_unique unique (id, user_id)
);

-- Index for querying tests by user and date
create index if not exists pts_tests_user_date_idx
  on public.pts_tests(user_id, test_date);

-- Helper function for auto-updating updated_at timestamp
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Trigger for auto-updating updated_at on pts_tests
drop trigger if exists pts_tests_set_updated_at on public.pts_tests;
create trigger pts_tests_set_updated_at
  before update on public.pts_tests
  for each row execute function public.set_updated_at();

-- 4. Create pts_topics table with composite foreign key
create table if not exists public.pts_topics (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null,
  user_id uuid not null,
  label text not null,
  done boolean not null default false,
  done_on date,
  revision_log jsonb not null default '[]'::jsonb,
  next_due date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pts_topics_test_user_fk
    foreign key (test_id, user_id) references public.pts_tests(id, user_id) on delete cascade,
  constraint pts_topics_unique_label_per_test
    unique (test_id, user_id, label)
);

-- Indexes for pts_topics
create index if not exists pts_topics_test_idx
  on public.pts_topics(test_id);

create index if not exists pts_topics_user_idx
  on public.pts_topics(user_id);

create index if not exists pts_topics_next_due_idx
  on public.pts_topics(user_id, next_due);

-- Trigger for auto-updating updated_at on pts_topics
drop trigger if exists pts_topics_set_updated_at on public.pts_topics;
create trigger pts_topics_set_updated_at
  before update on public.pts_topics
  for each row execute function public.set_updated_at();

-- 5. Row Level Security (RLS)
alter table public.pts_tests enable row level security;
alter table public.pts_topics enable row level security;

-- Policies for pts_tests
drop policy if exists "pts_tests_all" on public.pts_tests;
create policy "pts_tests_all" on public.pts_tests
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Policies for pts_topics
drop policy if exists "pts_topics_all" on public.pts_topics;
create policy "pts_topics_all" on public.pts_topics
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
