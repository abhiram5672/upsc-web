-- Migration: Add install_prompt_seen column to public.profiles table
-- Description: Tracks whether the user has seen or dismissed the "Install Revizora on your phone" prompt.

alter table public.profiles
  add column if not exists install_prompt_seen boolean default false;
