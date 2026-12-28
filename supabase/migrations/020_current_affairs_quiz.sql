-- ============================================================
-- Migration 020: Current Affairs Quiz Attempts & RLS Policies
-- File: supabase/migrations/020_current_affairs_quiz.sql
--
-- IMPORTANT: Do NOT run automatically. Project owner runs
-- migrations manually in the Supabase Dashboard SQL Editor.
-- ============================================================

create table if not exists public.ca_quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('january', 'monthly', 'mixed')),
  month smallint null check (month between 1 and 11),
  question_count smallint not null,
  correct smallint not null,
  incorrect smallint not null,
  unanswered smallint not null,
  score numeric(6, 2) not null,
  accuracy_percent smallint null,
  questions jsonb not null,
  started_at timestamptz not null,
  finished_at timestamptz not null
);

create index if not exists ca_quiz_attempts_user_finished_idx
  on public.ca_quiz_attempts(user_id, finished_at desc);

alter table public.ca_quiz_attempts enable row level security;

drop policy if exists "ca_quiz_attempts_select_own" on public.ca_quiz_attempts;
create policy "ca_quiz_attempts_select_own" on public.ca_quiz_attempts
  for select using (auth.uid() = user_id);

drop policy if exists "ca_quiz_attempts_insert_own" on public.ca_quiz_attempts;
create policy "ca_quiz_attempts_insert_own" on public.ca_quiz_attempts
  for insert with check (auth.uid() = user_id);

drop policy if exists "ca_quiz_attempts_update_own" on public.ca_quiz_attempts;
create policy "ca_quiz_attempts_update_own" on public.ca_quiz_attempts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "ca_quiz_attempts_delete_own" on public.ca_quiz_attempts;
create policy "ca_quiz_attempts_delete_own" on public.ca_quiz_attempts
  for delete using (auth.uid() = user_id);
