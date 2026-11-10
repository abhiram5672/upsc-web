-- Add welcome_seen_at timestamp to profiles table to track first-time welcome experience completion
alter table public.profiles add column if not exists welcome_seen_at timestamptz null;
