-- ============================================================
-- Migration 003: Notifications & User Activity Logs
-- File: supabase/migrations/003_notifications.sql
-- ============================================================

-- 1. Create notifications table
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  sender_name text,
  type text not null,
  title text not null,
  body text not null,
  action_route text default '/today',
  priority text default 'normal' check (priority in ('normal', 'high', 'urgent')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Index for fast user notification retrieval
create index if not exists notifications_user_created_idx
  on public.notifications(user_id, created_at desc);

-- 2. Create user_activity_logs table
create table if not exists public.user_activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date date not null default current_date,
  last_active_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_activity_logs_user_date_unique unique (user_id, activity_date)
);

create index if not exists user_activity_logs_user_date_idx
  on public.user_activity_logs(user_id, activity_date);

-- 3. Enable RLS
alter table public.notifications enable row level security;
alter table public.user_activity_logs enable row level security;

-- Policies for notifications
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  using (user_id = auth.uid());

drop policy if exists "notifications_insert_all" on public.notifications;
create policy "notifications_insert_all"
  on public.notifications for insert
  with check (auth.uid() is not null);

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  using (user_id = auth.uid());

-- Policies for user_activity_logs
drop policy if exists "user_activity_logs_own" on public.user_activity_logs;
create policy "user_activity_logs_own"
  on public.user_activity_logs for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 4. Enable Supabase Realtime for notifications table
do $$
begin
  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' 
      and schemaname = 'public' 
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
exception
  when undefined_object then null;
end $$;
