-- ============================================================
-- Migration 018: Current Affairs Content Tables, Indexes & RLS
-- File: supabase/migrations/018_current_affairs.sql
--
-- IMPORTANT: Do NOT run automatically. Project owner runs
-- migrations manually in the Supabase Dashboard SQL Editor.
-- ============================================================

-- 1. ca_subjects table
create table if not exists public.ca_subjects (
  id smallint primary key,
  name text unique not null,
  sort_order smallint not null
);

-- 2. ca_topics table
create table if not exists public.ca_topics (
  id integer primary key,
  sort_order integer unique not null,
  title text not null,
  year smallint not null default 2026,
  month smallint not null check (month between 1 and 11),
  subject_id smallint not null references public.ca_subjects(id),
  source_page integer,
  facts jsonb not null,
  cue jsonb not null,
  created_at timestamptz not null default now()
);

-- 3. ca_january_quiz table
create table if not exists public.ca_january_quiz (
  id serial primary key,
  prompt text not null,
  options jsonb not null,
  correct_index smallint not null,
  explanation text,
  item_id integer null references public.ca_topics(id)
);

-- 4. Indexes
create index if not exists ca_topics_month_idx
  on public.ca_topics(month);

create index if not exists ca_topics_subject_id_idx
  on public.ca_topics(subject_id);

create index if not exists ca_topics_month_subject_id_idx
  on public.ca_topics(month, subject_id);

-- 5. Row Level Security (RLS)
alter table public.ca_subjects enable row level security;
alter table public.ca_topics enable row level security;
alter table public.ca_january_quiz enable row level security;

-- Signed-in users (authenticated role) may SELECT only.
-- No INSERT, UPDATE, or DELETE policies for users; writes use the service role key.
drop policy if exists "ca_subjects_select_authenticated" on public.ca_subjects;
create policy "ca_subjects_select_authenticated" on public.ca_subjects
  for select
  to authenticated
  using (true);

drop policy if exists "ca_topics_select_authenticated" on public.ca_topics;
create policy "ca_topics_select_authenticated" on public.ca_topics
  for select
  to authenticated
  using (true);

drop policy if exists "ca_january_quiz_select_authenticated" on public.ca_january_quiz;
create policy "ca_january_quiz_select_authenticated" on public.ca_january_quiz
  for select
  to authenticated
  using (true);
