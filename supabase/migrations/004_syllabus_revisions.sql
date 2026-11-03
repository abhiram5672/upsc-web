-- ============================================================
-- Migration 004: Syllabus Topic & Subtopic Auto-Revision Scheduling
-- File: supabase/migrations/004_syllabus_revisions.sql
-- ============================================================

-- 1. Function to recalculate topic completion, revision log & next due date
create or replace function public.recalc_topic(p_topic_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t record;
  sub_total int;
  sub_done int;
  is_done boolean;
  gaps int[];
  stage int;
  new_completed date;
  new_next date;
  base date;
begin
  select * into t from public.topics where id = p_topic_id for update;
  if not found then return; end if;

  select count(*), count(*) filter (where done)
    into sub_total, sub_done
    from public.subtopics where topic_id = p_topic_id;

  if sub_total > 0 then
    is_done := (sub_done = sub_total);
  else
    is_done := coalesce(t.manual_done, false);
  end if;

  new_completed := t.completed_on;
  if is_done and new_completed is null then
    new_completed := current_date;
  elsif not is_done and (t.revision_log is null or jsonb_array_length(t.revision_log) = 0) then
    new_completed := null;
  end if;

  select revision_gaps into gaps from public.settings where user_id = t.user_id;
  if gaps is null or array_length(gaps, 1) is null or array_length(gaps, 1) = 0 then
    gaps := '{1,7,30}';
  end if;

  stage := coalesce(jsonb_array_length(t.revision_log), 0);
  new_next := null;
  if new_completed is not null and stage < array_length(gaps, 1) then
    if stage = 0 then
      base := new_completed;
    else
      base := (t.revision_log ->> (stage - 1))::date;
    end if;
    new_next := base + (gaps[stage + 1] || ' days')::interval;
  end if;

  update public.topics
    set completed_on = new_completed,
        next_due = new_next,
        updated_at = now()
    where id = p_topic_id;
end;
$$;

-- 2. Trigger on subtopics after change to automatically recalculate parent topic
create or replace function public.subtopics_after_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.recalc_topic(old.topic_id);
    return old;
  else
    perform public.recalc_topic(new.topic_id);
    return new;
  end if;
end;
$$;

drop trigger if exists subtopics_after_change_trg on public.subtopics;
create trigger subtopics_after_change_trg
  after insert or update or delete on public.subtopics
  for each row execute function public.subtopics_after_change();

-- 3. Stored procedure: set_subtopic_done
create or replace function public.set_subtopic_done(p_subtopic_id uuid, p_done boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  owns boolean;
  v_topic_id uuid;
begin
  select exists(
    select 1 from public.subtopics s
    join public.topics t on t.id = s.topic_id
    where s.id = p_subtopic_id and t.user_id = auth.uid()
  ) into owns;
  if not owns then
    raise exception 'Subtopic not found.';
  end if;

  update public.subtopics
    set done = p_done,
        done_on = case when p_done then current_date else null end
    where id = p_subtopic_id
    returning topic_id into v_topic_id;

  perform public.recalc_topic(v_topic_id);
end;
$$;

-- 4. Stored procedure: set_topic_done
create or replace function public.set_topic_done(p_topic_id uuid, p_done boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.topics where id = p_topic_id and user_id = auth.uid()) then
    raise exception 'Topic not found.';
  end if;

  update public.topics
    set manual_done = p_done,
        updated_at = now()
    where id = p_topic_id;

  update public.subtopics
    set done = p_done,
        done_on = case when p_done then current_date else null end
    where topic_id = p_topic_id;

  perform public.recalc_topic(p_topic_id);
end;
$$;

-- 5. Stored procedure: complete_revision
create or replace function public.complete_revision(p_topic_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t record;
  gaps int[];
begin
  select * into t from public.topics where id = p_topic_id and user_id = auth.uid() for update;
  if not found then raise exception 'Topic not found.'; end if;
  if t.completed_on is null then
    raise exception 'Finish the topic first. Revisions start once it is complete.';
  end if;

  select revision_gaps into gaps from public.settings where user_id = t.user_id;
  if gaps is null or array_length(gaps, 1) is null or array_length(gaps, 1) = 0 then
    gaps := '{1,7,30}';
  end if;

  if coalesce(jsonb_array_length(t.revision_log), 0) >= array_length(gaps, 1) then
    raise exception 'All revisions are already done.';
  end if;

  update public.topics
    set revision_log = coalesce(t.revision_log, '[]'::jsonb) || to_jsonb(current_date::text)
    where id = p_topic_id;

  perform public.recalc_topic(p_topic_id);
end;
$$;

-- 6. Stored procedure: undo_revision
create or replace function public.undo_revision(p_topic_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t record;
  v_len int;
  new_log jsonb;
begin
  select * into t from public.topics where id = p_topic_id and user_id = auth.uid() for update;
  if not found then raise exception 'Topic not found.'; end if;

  v_len := coalesce(jsonb_array_length(t.revision_log), 0);
  if v_len = 0 then return; end if;

  select coalesce(jsonb_agg(elem), '[]'::jsonb) into new_log
    from jsonb_array_elements_text(t.revision_log) with ordinality as arr(elem, idx)
    where idx < v_len;

  update public.topics
    set revision_log = new_log
    where id = p_topic_id;

  perform public.recalc_topic(p_topic_id);
end;
$$;

-- Permissions & Schema Cache Reload
grant execute on function public.recalc_topic(uuid) to authenticated, anon;
grant execute on function public.set_subtopic_done(uuid, boolean) to authenticated, anon;
grant execute on function public.set_topic_done(uuid, boolean) to authenticated, anon;
grant execute on function public.complete_revision(uuid) to authenticated, anon;
grant execute on function public.undo_revision(uuid) to authenticated, anon;

notify pgrst, 'reload schema';
