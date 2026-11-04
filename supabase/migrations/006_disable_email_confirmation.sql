-- ============================================================
-- Migration 006: Auto-Confirm User Accounts (Disable Email Confirmation)
-- File: supabase/migrations/006_disable_email_confirmation.sql
-- ============================================================
-- 1. Creates a trigger on auth.users to auto-set email_confirmed_at
--    and confirmed_at on creation, so users can sign in immediately
-- 2. Confirms any existing unconfirmed user accounts
-- ============================================================

-- Function to automatically mark new users as confirmed
create or replace function public.auto_confirm_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
  new.confirmed_at := coalesce(new.confirmed_at, now());
  return new;
end;
$$;

-- Trigger before insert on auth.users
drop trigger if exists on_auth_user_auto_confirm on auth.users;
create trigger on_auth_user_auto_confirm
  before insert on auth.users
  for each row
  execute function public.auto_confirm_new_user();

-- Auto-confirm any existing unconfirmed user accounts
update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now()),
    confirmed_at = coalesce(confirmed_at, now())
where email_confirmed_at is null;

-- Ensure profiles table has has_completed_tour column
alter table public.profiles add column if not exists has_completed_tour boolean default false;
