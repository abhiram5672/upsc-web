-- ============================================================
-- Migration 019: Current Affairs User Progress, Reviews & Settings
-- File: supabase/migrations/019_current_affairs_progress.sql
--
-- IMPORTANT: Do NOT run automatically. Project owner runs
-- migrations manually in the Supabase Dashboard SQL Editor.
-- ============================================================

-- 1. ca_user_progress table
create table if not exists public.ca_user_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id integer not null references public.ca_topics(id),
  read_on date null,
  saved boolean not null default false,
  note text not null default '',
  last_viewed_at timestamptz null,
  primary key (user_id, topic_id)
);

-- 2. ca_user_reviews table
create table if not exists public.ca_user_reviews (
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id integer not null references public.ca_topics(id),
  level smallint not null default 0 check (level between 0 and 7),
  due_on date not null,
  events jsonb not null default '[]'::jsonb,
  primary key (user_id, topic_id)
);

-- 3. ca_user_settings table
create table if not exists public.ca_user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_kind text not null default 'fixed' check (plan_kind in ('fixed', 'deadline')),
  plan_num smallint not null default 15 check (plan_num between 1 and 500),
  plan_date date null,
  last_topic_id integer null references public.ca_topics(id),
  updated_at timestamptz not null default now()
);

-- 4. Indexes
create index if not exists ca_user_reviews_user_due_idx
  on public.ca_user_reviews(user_id, due_on);

create index if not exists ca_user_progress_user_read_idx
  on public.ca_user_progress(user_id, read_on);

-- 5. Row Level Security (RLS)
alter table public.ca_user_progress enable row level security;
alter table public.ca_user_reviews enable row level security;
alter table public.ca_user_settings enable row level security;

-- Policies for ca_user_progress
drop policy if exists "ca_user_progress_select_own" on public.ca_user_progress;
create policy "ca_user_progress_select_own" on public.ca_user_progress
  for select using (auth.uid() = user_id);

drop policy if exists "ca_user_progress_insert_own" on public.ca_user_progress;
create policy "ca_user_progress_insert_own" on public.ca_user_progress
  for insert with check (auth.uid() = user_id);

drop policy if exists "ca_user_progress_update_own" on public.ca_user_progress;
create policy "ca_user_progress_update_own" on public.ca_user_progress
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "ca_user_progress_delete_own" on public.ca_user_progress;
create policy "ca_user_progress_delete_own" on public.ca_user_progress
  for delete using (auth.uid() = user_id);

-- Policies for ca_user_reviews
drop policy if exists "ca_user_reviews_select_own" on public.ca_user_reviews;
create policy "ca_user_reviews_select_own" on public.ca_user_reviews
  for select using (auth.uid() = user_id);

drop policy if exists "ca_user_reviews_insert_own" on public.ca_user_reviews;
create policy "ca_user_reviews_insert_own" on public.ca_user_reviews
  for insert with check (auth.uid() = user_id);

drop policy if exists "ca_user_reviews_update_own" on public.ca_user_reviews;
create policy "ca_user_reviews_update_own" on public.ca_user_reviews
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "ca_user_reviews_delete_own" on public.ca_user_reviews;
create policy "ca_user_reviews_delete_own" on public.ca_user_reviews
  for delete using (auth.uid() = user_id);

-- Policies for ca_user_settings
drop policy if exists "ca_user_settings_select_own" on public.ca_user_settings;
create policy "ca_user_settings_select_own" on public.ca_user_settings
  for select using (auth.uid() = user_id);

drop policy if exists "ca_user_settings_insert_own" on public.ca_user_settings;
create policy "ca_user_settings_insert_own" on public.ca_user_settings
  for insert with check (auth.uid() = user_id);

drop policy if exists "ca_user_settings_update_own" on public.ca_user_settings;
create policy "ca_user_settings_update_own" on public.ca_user_settings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "ca_user_settings_delete_own" on public.ca_user_settings;
create policy "ca_user_settings_delete_own" on public.ca_user_settings
  for delete using (auth.uid() = user_id);
