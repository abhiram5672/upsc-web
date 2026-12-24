-- ============================================================
-- Migration 017: Add elapsed time column to quiz_attempts
-- File: supabase/migrations/017_quiz_attempt_time.sql
--
-- IMPORTANT: Do NOT run automatically. Project owner runs
-- migrations manually in the Supabase Dashboard SQL Editor.
-- ============================================================

alter table public.quiz_attempts
  add column if not exists seconds_taken integer null
  check (seconds_taken is null or seconds_taken >= 0);
