-- ============================================================
-- Migration 007: Add delete_group RPC function
-- File: supabase/migrations/007_delete_group_function.sql
-- ============================================================

create or replace function public.delete_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  -- Verify caller is creator or admin member of group
  select (g.created_by = v_uid or coalesce(gm.role, '') = 'admin') into v_is_admin
  from public.groups g
  left join public.group_members gm on gm.group_id = g.id and gm.user_id = v_uid
  where g.id = p_group_id;

  if coalesce(v_is_admin, false) is false then
    raise exception 'Unauthorized: Only group admins can delete this group';
  end if;

  -- Delete all group members
  delete from public.group_members where group_id = p_group_id;

  -- Delete the group itself
  delete from public.groups where id = p_group_id;
end;
$$;
