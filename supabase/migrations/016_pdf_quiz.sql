-- ============================================================
-- Migration 016: PDF Quiz Tables, Indexes, and RLS Policies
-- File: supabase/migrations/016_pdf_quiz.sql
--
-- IMPORTANT: Do NOT run automatically. Project owner runs
-- migrations manually in the Supabase Dashboard SQL Editor.
-- ============================================================

-- 1. quizzes table
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  question_count int not null default 0,
  answered_key_count int not null default 0,
  key_format text not null default 'none' check (
    key_format in ('format_a', 'format_b', 'plain', 'none')
  ),
  source_files jsonb not null default '[]'::jsonb,
  warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quizzes_user_id_id_unique unique (id, user_id)
);

create index if not exists quizzes_user_id_idx
  on public.quizzes(user_id);

-- Trigger for auto-updating updated_at on quizzes (uses helper from 001_pts_tables.sql)
drop trigger if exists quizzes_set_updated_at on public.quizzes;
create trigger quizzes_set_updated_at
  before update on public.quizzes
  for each row execute function public.set_updated_at();

-- 2. quiz_questions table
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_number int not null,
  question_text text not null,
  options jsonb not null default '[]'::jsonb,
  correct_answer text check (
    correct_answer is null or correct_answer in ('A', 'B', 'C', 'D', 'E')
  ),
  explanation jsonb,
  warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint quiz_questions_quiz_user_fk
    foreign key (quiz_id, user_id) references public.quizzes(id, user_id) on delete cascade,
  constraint quiz_questions_unique_number_per_quiz
    unique (quiz_id, question_number)
);

create index if not exists quiz_questions_quiz_id_idx
  on public.quiz_questions(quiz_id);

create index if not exists quiz_questions_user_id_idx
  on public.quiz_questions(user_id);

-- 3. quiz_attempts table
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  total_questions int not null default 0,
  with_key_count int not null default 0,
  answered_count int not null default 0,
  correct_count int not null default 0,
  wrong_count int not null default 0,
  score_percent numeric(5, 2) not null default 0,
  scope text not null default 'all' check (scope in ('all', 'wrong')),
  question_numbers integer[] null,
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint quiz_attempts_quiz_user_fk
    foreign key (quiz_id, user_id) references public.quizzes(id, user_id) on delete cascade
);

create index if not exists quiz_attempts_quiz_id_idx
  on public.quiz_attempts(quiz_id);

create index if not exists quiz_attempts_user_id_idx
  on public.quiz_attempts(user_id);

-- 4. Row Level Security (RLS)
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;

-- Policies for quizzes
drop policy if exists "quizzes_select_own" on public.quizzes;
create policy "quizzes_select_own" on public.quizzes
  for select using (auth.uid() = user_id);

drop policy if exists "quizzes_insert_own" on public.quizzes;
create policy "quizzes_insert_own" on public.quizzes
  for insert with check (auth.uid() = user_id);

drop policy if exists "quizzes_update_own" on public.quizzes;
create policy "quizzes_update_own" on public.quizzes
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "quizzes_delete_own" on public.quizzes;
create policy "quizzes_delete_own" on public.quizzes
  for delete using (auth.uid() = user_id);

-- Policies for quiz_questions
drop policy if exists "quiz_questions_select_own" on public.quiz_questions;
create policy "quiz_questions_select_own" on public.quiz_questions
  for select using (auth.uid() = user_id);

drop policy if exists "quiz_questions_insert_own" on public.quiz_questions;
create policy "quiz_questions_insert_own" on public.quiz_questions
  for insert with check (auth.uid() = user_id);

drop policy if exists "quiz_questions_update_own" on public.quiz_questions;
create policy "quiz_questions_update_own" on public.quiz_questions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "quiz_questions_delete_own" on public.quiz_questions;
create policy "quiz_questions_delete_own" on public.quiz_questions
  for delete using (auth.uid() = user_id);

-- Policies for quiz_attempts
drop policy if exists "quiz_attempts_select_own" on public.quiz_attempts;
create policy "quiz_attempts_select_own" on public.quiz_attempts
  for select using (auth.uid() = user_id);

drop policy if exists "quiz_attempts_insert_own" on public.quiz_attempts;
create policy "quiz_attempts_insert_own" on public.quiz_attempts
  for insert with check (auth.uid() = user_id);

drop policy if exists "quiz_attempts_update_own" on public.quiz_attempts;
create policy "quiz_attempts_update_own" on public.quiz_attempts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "quiz_attempts_delete_own" on public.quiz_attempts;
create policy "quiz_attempts_delete_own" on public.quiz_attempts
  for delete using (auth.uid() = user_id);
