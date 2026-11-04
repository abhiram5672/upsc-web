-- ============================================================
-- Migration 005: Fix Group Live Status & Leaderboard Functions
-- File: supabase/migrations/005_fix_groups_functions.sql
-- ============================================================
-- Fixes:
-- 1. "column reference 'user_id' is ambiguous" error in group_live_status
--    and group_leaderboard caused by PL/pgSQL variable collisions with
--    unqualified table columns in returns table(...)
-- 2. Returns avatar_id and is_paused columns expected by the web frontend
-- 3. Correctly joins active_timer to indicate live studying vs online/offline
-- ============================================================

-- 1. Live status: whether each member of a group is currently studying
create or replace function public.group_live_status(p_group_id uuid)
returns table(
  user_id uuid,
  display_name text,
  avatar_id int,
  is_studying boolean,
  is_paused boolean,
  activity text,
  subject text,
  started_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = auth.uid()
  ) then
    raise exception 'You are not a member of this group.';
  end if;

  return query
    select
      p.id as user_id,
      p.display_name,
      p.avatar_id,
      (at.start_time is not null) as is_studying,
      false as is_paused,
      at.activity,
      case when at.start_time is not null and coalesce(p.show_subject_to_groups, false) then at.subject else null end as subject,
      at.start_time as started_at
    from public.group_members gm
    join public.profiles p on p.id = gm.user_id
    left join public.active_timer at on at.user_id = gm.user_id
    where gm.group_id = p_group_id
    order by (at.start_time is not null) desc, p.display_name;
end;
$$;

-- 2. Leaderboard: total seconds studied per member within a date range (inclusive)
create or replace function public.group_leaderboard(p_group_id uuid, p_start date, p_end date)
returns table(
  user_id uuid,
  display_name text,
  avatar_id int,
  total_seconds bigint,
  is_me boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = auth.uid()
  ) then
    raise exception 'You are not a member of this group.';
  end if;

  return query
    select
      p.id as user_id,
      p.display_name,
      p.avatar_id,
      coalesce(sum(extract(epoch from (tl.end_time - tl.start_time)))::bigint, 0) as total_seconds,
      (p.id = auth.uid()) as is_me
    from public.group_members gm
    join public.profiles p on p.id = gm.user_id
    left join public.time_log tl
      on tl.user_id = gm.user_id
      and tl.log_date >= p_start
      and tl.log_date <= p_end
    where gm.group_id = p_group_id
    group by p.id, p.display_name, p.avatar_id
    order by total_seconds desc;
end;
$$;
