-- ============================================================
-- Migration 009: Per-Subtopic Revision Scheduling
-- File: supabase/migrations/009_subtopic_revisions.sql
-- ============================================================

-- 1. Add revision columns to subtopics table
alter table public.subtopics
  add column if not exists revision_log jsonb not null default '[]'::jsonb,
  add column if not exists next_due date;

create index if not exists subtopics_next_due_idx on public.subtopics(next_due) where done;

-- 2. Populate next_due for already-done subtopics that don't have next_due yet
do $$
declare
  r record;
  gaps int[];
  base date;
  stg int;
begin
  for r in
    select s.id, s.done_on, s.revision_log, t.user_id
    from public.subtopics s
    join public.topics t on t.id = s.topic_id
    where s.done and s.next_due is null
  loop
    select revision_gaps into gaps from public.settings where user_id = r.user_id;
    if gaps is null or array_length(gaps, 1) is null or array_length(gaps, 1) = 0 then
      gaps := '{1,7,30}';
    end if;

    stg := coalesce(jsonb_array_length(r.revision_log), 0);
    if stg < array_length(gaps, 1) then
      if stg = 0 then
        base := coalesce(r.done_on, current_date);
      else
        base := (r.revision_log ->> (stg - 1))::date;
      end if;
      update public.subtopics
        set next_due = base + (gaps[stg + 1] || ' days')::interval
        where id = r.id;
    end if;
  end loop;
end;
$$;

-- 3. Update recalc_topic:
-- When a topic has subtopics, its revisions are handled per subtopic!
-- The topic's next_due is set to null so that the topic as a whole
-- does not duplicate in the revision queue.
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
    new_completed := case when is_done then coalesce(t.completed_on, current_date) else null end;
    -- For topics with subtopics, revisions are scheduled per subtopic, not on the parent topic
    new_next := null;
  else
    is_done := coalesce(t.manual_done, false);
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
  end if;

  update public.topics
    set completed_on = new_completed,
        next_due = new_next,
        updated_at = now()
    where id = p_topic_id;
end;
$$;

-- 4. Update set_subtopic_done to schedule revision for the subtopic immediately upon completion
create or replace function public.set_subtopic_done(p_subtopic_id uuid, p_done boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  gaps int[];
  new_next date;
begin
  select s.*, t.user_id into s
    from public.subtopics s
    join public.topics t on t.id = s.topic_id
    where s.id = p_subtopic_id and t.user_id = auth.uid();
  if not found then
    raise exception 'Subtopic not found.';
  end if;

  if p_done then
    select revision_gaps into gaps from public.settings where user_id = s.user_id;
    if gaps is null or array_length(gaps, 1) is null or array_length(gaps, 1) = 0 then
      gaps := '{1,7,30}';
    end if;

    new_next := coalesce(s.next_due, current_date + (gaps[1] || ' days')::interval);

    update public.subtopics
      set done = true,
          done_on = coalesce(done_on, current_date),
          next_due = new_next
      where id = p_subtopic_id;
  else
    update public.subtopics
      set done = false,
          done_on = null,
          revision_log = '[]'::jsonb,
          next_due = null
      where id = p_subtopic_id;
  end if;

  perform public.recalc_topic(s.topic_id);
end;
$$;

-- 5. Stored procedure: complete_subtopic_revision
create or replace function public.complete_subtopic_revision(p_subtopic_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  gaps int[];
  stage int;
  base date;
  new_next date;
begin
  select s.*, t.user_id into s
    from public.subtopics s
    join public.topics t on t.id = s.topic_id
    where s.id = p_subtopic_id and t.user_id = auth.uid()
    for update;
  if not found then raise exception 'Subtopic not found.'; end if;
  if not s.done or s.done_on is null then
    raise exception 'Finish the subtopic first. Revisions start once it is complete.';
  end if;

  select revision_gaps into gaps from public.settings where user_id = s.user_id;
  if gaps is null or array_length(gaps, 1) is null or array_length(gaps, 1) = 0 then
    gaps := '{1,7,30}';
  end if;

  stage := coalesce(jsonb_array_length(s.revision_log), 0);
  if stage >= array_length(gaps, 1) then
    raise exception 'All revisions are already done.';
  end if;

  s.revision_log := coalesce(s.revision_log, '[]'::jsonb) || to_jsonb(current_date::text);
  stage := jsonb_array_length(s.revision_log);

  if stage < array_length(gaps, 1) then
    base := (s.revision_log ->> (stage - 1))::date;
    new_next := base + (gaps[stage + 1] || ' days')::interval;
  else
    new_next := null;
  end if;

  update public.subtopics
    set revision_log = s.revision_log,
        next_due = new_next
    where id = p_subtopic_id;
end;
$$;

-- 6. Stored procedure: undo_subtopic_revision
create or replace function public.undo_subtopic_revision(p_subtopic_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  gaps int[];
  v_len int;
  new_log jsonb;
  stage int;
  base date;
  new_next date;
begin
  select s.*, t.user_id into s
    from public.subtopics s
    join public.topics t on t.id = s.topic_id
    where s.id = p_subtopic_id and t.user_id = auth.uid()
    for update;
  if not found then raise exception 'Subtopic not found.'; end if;

  v_len := coalesce(jsonb_array_length(s.revision_log), 0);
  if v_len = 0 then return; end if;

  select coalesce(jsonb_agg(elem), '[]'::jsonb) into new_log
    from jsonb_array_elements_text(s.revision_log) with ordinality as arr(elem, idx)
    where idx < v_len;

  select revision_gaps into gaps from public.settings where user_id = s.user_id;
  if gaps is null or array_length(gaps, 1) is null or array_length(gaps, 1) = 0 then
    gaps := '{1,7,30}';
  end if;

  stage := jsonb_array_length(new_log);
  if stage = 0 then
    base := s.done_on;
  else
    base := (new_log ->> (stage - 1))::date;
  end if;

  if stage < array_length(gaps, 1) and base is not null then
    new_next := base + (gaps[stage + 1] || ' days')::interval;
  else
    new_next := null;
  end if;

  update public.subtopics
    set revision_log = new_log,
        next_due = new_next
    where id = p_subtopic_id;
end;
$$;

-- 7. Update set_topic_done
create or replace function public.set_topic_done(p_topic_id uuid, p_done boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t record;
  gaps int[];
  sub_count int;
begin
  select * into t from public.topics where id = p_topic_id and user_id = auth.uid();
  if not found then
    raise exception 'Topic not found.';
  end if;

  select count(*) into sub_count from public.subtopics where topic_id = p_topic_id;

  select revision_gaps into gaps from public.settings where user_id = t.user_id;
  if gaps is null or array_length(gaps, 1) is null or array_length(gaps, 1) = 0 then
    gaps := '{1,7,30}';
  end if;

  if p_done then
    update public.topics set manual_done = true, updated_at = now() where id = p_topic_id;
    if sub_count > 0 then
      update public.subtopics
        set done = true,
            done_on = coalesce(done_on, current_date),
            next_due = coalesce(next_due, current_date + (gaps[1] || ' days')::interval)
        where topic_id = p_topic_id;
    end if;
  else
    update public.topics
      set manual_done = false,
          completed_on = null,
          revision_log = '[]'::jsonb,
          next_due = null,
          updated_at = now()
      where id = p_topic_id;
    if sub_count > 0 then
      update public.subtopics
        set done = false,
            done_on = null,
            revision_log = '[]'::jsonb,
            next_due = null
        where topic_id = p_topic_id;
    end if;
  end if;

  perform public.recalc_topic(p_topic_id);
end;
$$;

-- 8. Permissions & Schema Reload
grant execute on function public.complete_subtopic_revision(uuid) to authenticated, anon;
grant execute on function public.undo_subtopic_revision(uuid) to authenticated, anon;
grant execute on function public.set_subtopic_done(uuid, boolean) to authenticated, anon;
grant execute on function public.set_topic_done(uuid, boolean) to authenticated, anon;
grant execute on function public.recalc_topic(uuid) to authenticated, anon;

notify pgrst, 'reload schema';
