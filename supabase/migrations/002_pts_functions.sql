-- ============================================================
-- Migration 002: PTS Business Logic & Helper Functions
-- File: supabase/migrations/002_pts_functions.sql
-- ============================================================

-- ------------------------------------------------------------
-- HELPERS
-- ------------------------------------------------------------

-- H1. Current date in the user's configured time zone (default Asia/Kolkata)
create or replace function public.user_today()
returns date
language plpgsql
security invoker
stable
as $$
declare
  v_tz text;
begin
  select coalesce(nullif(trim(time_zone), ''), 'Asia/Kolkata')
    into v_tz
    from public.profiles
    where id = auth.uid();
  if v_tz is null then
    v_tz := 'Asia/Kolkata';
  end if;
  return (timezone(v_tz, now()))::date;
exception when others then
  return (timezone('Asia/Kolkata', now()))::date;
end;
$$;

-- H2. Returns user's PTS revision gaps (default {1,2,4,7})
create or replace function public.pts_gaps()
returns int[]
language plpgsql
security invoker
stable
as $$
declare
  v_gaps int[];
begin
  select pts_revision_gaps into v_gaps
    from public.settings
    where user_id = auth.uid();
  if v_gaps is null or array_length(v_gaps, 1) is null or array_length(v_gaps, 1) = 0 then
    v_gaps := '{1,2,4,7}';
  end if;
  return v_gaps;
end;
$$;

-- H3. Calculates next due date purely from inputs (immutable)
create or replace function public.revision_next_due(p_done_on date, p_log jsonb, p_gaps int[])
returns date
language plpgsql
security invoker
immutable
as $$
declare
  v_stage int;
  v_len int;
  v_base date;
  v_gap_days int;
begin
  if p_done_on is null or p_gaps is null then
    return null;
  end if;

  v_len := coalesce(array_length(p_gaps, 1), 0);
  if v_len = 0 then
    return null;
  end if;

  v_stage := coalesce(jsonb_array_length(p_log), 0);
  if v_stage >= v_len then
    return null; -- All revisions completed
  end if;

  v_gap_days := p_gaps[v_stage + 1];

  if v_stage = 0 then
    v_base := p_done_on;
  else
    v_base := (p_log ->> (v_stage - 1))::date;
  end if;

  return v_base + (v_gap_days || ' days')::interval;
end;
$$;

-- ------------------------------------------------------------
-- TEST FUNCTIONS
-- ------------------------------------------------------------

-- 1. Upsert Test
create or replace function public.pts_upsert_test(
  p_id uuid default null,
  p_title text default '',
  p_type text default 'PTS test',
  p_date date default null,
  p_start timestamptz default null,
  p_end timestamptz default null,
  p_covers text[] default '{}',
  p_notes text default '',
  p_score numeric default null
)
returns public.pts_tests
language plpgsql
security invoker
as $$
declare
  v_row public.pts_tests;
  v_is_art boolean;
  v_prefix text;
  v_next_num int;
  v_test_no text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  v_is_art := (p_type in ('Revision (ART)', 'ART'));
  if v_is_art and (p_covers is null or array_length(p_covers, 1) is null or array_length(p_covers, 1) = 0) then
    raise exception 'Revision (ART) test requires at least one covered test.';
  end if;

  if p_id is null then
    -- Generate test_no based on type
    if p_type in ('Own test', 'OWN') then
      v_prefix := 'X';
    elsif p_type in ('CSAT test', 'CSAT') then
      v_prefix := 'CSAT';
    elsif p_type in ('Revision (ART)', 'ART') then
      v_prefix := 'ART';
    elsif p_type in ('Comprehensive test', 'COMP') then
      v_prefix := 'COMP';
    elsif p_type in ('Mock test', 'MOCK') then
      v_prefix := 'MOCK';
    else
      v_prefix := 'PTS';
    end if;

    select coalesce(max(substring(test_no from ('^' || v_prefix || ' ([0-9]+)$'))::int), 0) + 1
      into v_next_num
      from public.pts_tests
      where user_id = auth.uid()
        and test_no ~ ('^' || v_prefix || ' [0-9]+$');

    v_test_no := v_prefix || ' ' || lpad(v_next_num::text, 2, '0');

    insert into public.pts_tests (
      user_id, test_no, title, type, test_date, start_time, end_time, covers, notes, score, completed
    ) values (
      auth.uid(), v_test_no, trim(p_title), p_type, p_date, p_start, p_end, coalesce(p_covers, '{}'), coalesce(p_notes, ''), p_score, false
    ) returning * into v_row;
  else
    update public.pts_tests
      set title = trim(p_title),
          type = p_type,
          test_date = p_date,
          start_time = p_start,
          end_time = p_end,
          covers = coalesce(p_covers, '{}'),
          notes = coalesce(p_notes, ''),
          score = p_score,
          updated_at = now()
      where id = p_id and user_id = auth.uid()
      returning * into v_row;

    if not found then
      raise exception 'Test not found.';
    end if;
  end if;

  return v_row;
end;
$$;

-- 2. Delete Test
create or replace function public.pts_delete_test(p_id uuid)
returns void
language plpgsql
security invoker
as $$
begin
  delete from public.pts_tests where id = p_id and user_id = auth.uid();
  if not found then
    raise exception 'Test not found.';
  end if;
end;
$$;

-- 3. Set Test Completed
create or replace function public.pts_set_test_completed(p_id uuid, p_completed boolean)
returns public.pts_tests
language plpgsql
security invoker
as $$
declare
  v_test public.pts_tests;
begin
  update public.pts_tests
    set completed = p_completed,
        updated_at = now()
    where id = p_id and user_id = auth.uid()
    returning * into v_test;

  if not found then
    raise exception 'Test not found.';
  end if;

  -- If marked uncompleted, clear all topic revision progression
  if not p_completed then
    update public.pts_topics
      set done = false,
          done_on = null,
          revision_log = '[]'::jsonb,
          next_due = null,
          updated_at = now()
      where test_id = p_id and user_id = auth.uid();
  end if;

  return v_test;
end;
$$;

-- 4. Add Topic
create or replace function public.pts_add_topic(p_test_id uuid, p_label text)
returns public.pts_topics
language plpgsql
security invoker
as $$
declare
  v_test public.pts_tests;
  v_topic public.pts_topics;
begin
  select * into v_test
    from public.pts_tests
    where id = p_test_id and user_id = auth.uid();

  if not found then
    raise exception 'Test not found.';
  end if;

  if v_test.type in ('Revision (ART)', 'ART') then
    raise exception 'Cannot manually add topics to Revision (ART) tests.';
  end if;

  if length(trim(p_label)) = 0 then
    raise exception 'Topic label cannot be empty.';
  end if;

  insert into public.pts_topics (test_id, user_id, label)
    values (p_test_id, auth.uid(), trim(p_label))
    returning * into v_topic;

  return v_topic;
end;
$$;

-- 5. Edit Topic
create or replace function public.pts_edit_topic(p_id uuid, p_label text)
returns public.pts_topics
language plpgsql
security invoker
as $$
declare
  v_topic public.pts_topics;
begin
  if length(trim(p_label)) = 0 then
    raise exception 'Topic label cannot be empty.';
  end if;

  update public.pts_topics
    set label = trim(p_label),
        updated_at = now()
    where id = p_id and user_id = auth.uid()
    returning * into v_topic;

  if not found then
    raise exception 'Topic not found.';
  end if;

  return v_topic;
end;
$$;

-- 6. Delete Topic
create or replace function public.pts_delete_topic(p_id uuid)
returns void
language plpgsql
security invoker
as $$
begin
  delete from public.pts_topics where id = p_id and user_id = auth.uid();
  if not found then
    raise exception 'Topic not found.';
  end if;
end;
$$;

-- 7. Set Topic Done / Undone
create or replace function public.pts_set_topic_done(p_id uuid, p_done boolean)
returns public.pts_topics
language plpgsql
security invoker
as $$
declare
  v_topic public.pts_topics;
  v_today date;
  v_gaps int[];
  v_next date;
begin
  v_today := public.user_today();
  v_gaps := public.pts_gaps();

  if p_done then
    v_next := public.revision_next_due(v_today, '[]'::jsonb, v_gaps);
    update public.pts_topics
      set done = true,
          done_on = v_today,
          revision_log = '[]'::jsonb,
          next_due = v_next,
          updated_at = now()
      where id = p_id and user_id = auth.uid()
      returning * into v_topic;
  else
    update public.pts_topics
      set done = false,
          done_on = null,
          revision_log = '[]'::jsonb,
          next_due = null,
          updated_at = now()
      where id = p_id and user_id = auth.uid()
      returning * into v_topic;
  end if;

  if not found then
    raise exception 'Topic not found.';
  end if;

  return v_topic;
end;
$$;

-- 8. Complete Revision
create or replace function public.pts_complete_revision(p_topic_id uuid)
returns public.pts_topics
language plpgsql
security invoker
as $$
declare
  v_topic public.pts_topics;
  v_test public.pts_tests;
  v_today date;
  v_gaps int[];
  v_stage int;
  v_next date;
  v_new_log jsonb;
begin
  select * into v_topic
    from public.pts_topics
    where id = p_topic_id and user_id = auth.uid();

  if not found then
    raise exception 'Topic not found.';
  end if;

  select * into v_test
    from public.pts_tests
    where id = v_topic.test_id and user_id = auth.uid();

  if v_test.completed then
    raise exception 'Cannot revise topic: test is marked as completed.';
  end if;

  if not v_topic.done or v_topic.done_on is null then
    raise exception 'Topic must be marked studied before completing revisions.';
  end if;

  v_today := public.user_today();
  v_gaps := public.pts_gaps();
  v_stage := coalesce(jsonb_array_length(v_topic.revision_log), 0);

  if v_stage >= coalesce(array_length(v_gaps, 1), 0) then
    raise exception 'All revisions already completed.';
  end if;

  v_new_log := v_topic.revision_log || to_jsonb(v_today::text);
  v_next := public.revision_next_due(v_topic.done_on, v_new_log, v_gaps);

  update public.pts_topics
    set revision_log = v_new_log,
        next_due = v_next,
        updated_at = now()
    where id = p_topic_id and user_id = auth.uid()
    returning * into v_topic;

  return v_topic;
end;
$$;

-- 9. Undo Revision
create or replace function public.pts_undo_revision(p_topic_id uuid)
returns public.pts_topics
language plpgsql
security invoker
as $$
declare
  v_topic public.pts_topics;
  v_gaps int[];
  v_stage int;
  v_next date;
  v_new_log jsonb;
begin
  select * into v_topic
    from public.pts_topics
    where id = p_topic_id and user_id = auth.uid();

  if not found then
    raise exception 'Topic not found.';
  end if;

  v_stage := coalesce(jsonb_array_length(v_topic.revision_log), 0);
  if v_stage = 0 then
    raise exception 'No revisions to undo.';
  end if;

  v_gaps := public.pts_gaps();
  v_new_log := v_topic.revision_log - (v_stage - 1);
  v_next := public.revision_next_due(v_topic.done_on, v_new_log, v_gaps);

  update public.pts_topics
    set revision_log = v_new_log,
        next_due = v_next,
        updated_at = now()
    where id = p_topic_id and user_id = auth.uid()
    returning * into v_topic;

  return v_topic;
end;
$$;

-- ------------------------------------------------------------
-- DISPLAY & QUERY FUNCTIONS (Cards, Revisions, Dashboard)
-- ------------------------------------------------------------

-- 10. PTS Cards: Returns all cards with precomputed states and topics
create or replace function public.pts_cards()
returns jsonb
language plpgsql
security invoker
stable
as $$
declare
  v_today date;
  v_gaps int[];
  v_total_gaps int;
  v_upcoming_id uuid;
  v_result jsonb;
begin
  v_today := public.user_today();
  v_gaps := public.pts_gaps();
  v_total_gaps := coalesce(array_length(v_gaps, 1), 4);

  -- Single earliest uncompleted test with test_date >= today
  select id into v_upcoming_id
    from public.pts_tests
    where user_id = auth.uid()
      and not completed
      and test_date is not null
      and test_date >= v_today
    order by test_date asc, coalesce(start_time, '9999-12-31'::timestamptz) asc, created_at asc
    limit 1;

  with topic_agg as (
    select
      tp.test_id,
      count(*)::int as total_topics,
      count(*) filter (where tp.done)::int as done_topics,
      jsonb_agg(
        jsonb_build_object(
          'id', tp.id,
          'label', tp.label,
          'done', tp.done,
          'done_on', tp.done_on,
          'revision_log', tp.revision_log,
          'revision_stage', coalesce(jsonb_array_length(tp.revision_log), 0),
          'total_revisions', v_total_gaps,
          'next_due', tp.next_due,
          'is_overdue', (tp.done and not t.completed and tp.next_due is not null and tp.next_due < v_today),
          'is_due_today', (tp.done and not t.completed and tp.next_due is not null and tp.next_due = v_today),
          'status_text', case
            when t.completed then 'Paused, test completed'
            when not tp.done then 'Not studied'
            when coalesce(jsonb_array_length(tp.revision_log), 0) >= v_total_gaps then 'All revisions done'
            when tp.next_due is not null then
              'Rev ' || (coalesce(jsonb_array_length(tp.revision_log), 0) + 1)::text ||
              ' of ' || v_total_gaps::text || ', due ' || to_char(tp.next_due, 'DD Mon')
            else 'Not studied'
          end
        ) order by tp.created_at asc
      ) as topics_list
    from public.pts_topics tp
    join public.pts_tests t on t.id = tp.test_id
    where tp.user_id = auth.uid()
    group by tp.test_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'test_no', t.test_no,
        'title', t.title,
        'type', t.type,
        'test_date', t.test_date,
        'start_time', t.start_time,
        'end_time', t.end_time,
        'covers', t.covers,
        'notes', t.notes,
        'score', t.score,
        'completed', t.completed,
        'card_state', case
          when t.completed then 'completed'
          when t.id = v_upcoming_id then 'upcoming'
          else 'pending'
        end,
        'topics_total', coalesce(ta.total_topics, 0),
        'topics_done', coalesce(ta.done_topics, 0),
        'progress', case
          when coalesce(ta.total_topics, 0) = 0 then 0.0
          else round(ta.done_topics::numeric / ta.total_topics::numeric, 2)
        end,
        'topics', coalesce(ta.topics_list, '[]'::jsonb)
      ) order by
        case when t.completed then 2 else 1 end,
        coalesce(t.test_date, '9999-12-31'::date) asc,
        t.created_at asc
    ),
    '[]'::jsonb
  ) into v_result
  from public.pts_tests t
  left join topic_agg ta on ta.test_id = t.id
  where t.user_id = auth.uid();

  return v_result;
end;
$$;

-- 11. Revisions Due (Next 7 days + Overdue)
create or replace function public.pts_revisions_due()
returns jsonb
language plpgsql
security invoker
stable
as $$
declare
  v_today date;
  v_gaps int[];
  v_total_gaps int;
  v_result jsonb;
begin
  v_today := public.user_today();
  v_gaps := public.pts_gaps();
  v_total_gaps := coalesce(array_length(v_gaps, 1), 4);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'topic_id', tp.id,
        'topic_label', tp.label,
        'test_id', t.id,
        'test_no', t.test_no,
        'test_title', t.title,
        'test_type', t.type,
        'done_on', tp.done_on,
        'revision_stage', coalesce(jsonb_array_length(tp.revision_log), 0) + 1,
        'total_revisions', v_total_gaps,
        'next_due', tp.next_due,
        'bucket', case
          when tp.next_due < v_today then 'overdue'
          when tp.next_due = v_today then 'today'
          else 'next_7_days'
        end,
        'days_diff', (tp.next_due - v_today)
      ) order by tp.next_due asc, tp.created_at asc
    ),
    '[]'::jsonb
  ) into v_result
  from public.pts_topics tp
  join public.pts_tests t on t.id = tp.test_id
  where tp.user_id = auth.uid()
    and not t.completed
    and tp.done
    and tp.next_due is not null
    and tp.next_due <= (v_today + interval '7 days');

  return v_result;
end;
$$;

-- 12. PTS Dashboard Summary Block
create or replace function public.pts_dashboard()
returns jsonb
language plpgsql
security invoker
stable
as $$
declare
  v_today date;
  v_next_test record;
  v_overdue_count int := 0;
  v_due_today_count int := 0;
  v_due_7_days_count int := 0;
  v_total_tests int := 0;
  v_completed_tests int := 0;
begin
  v_today := public.user_today();

  -- Test counts
  select
    count(*)::int,
    count(*) filter (where completed)::int
  into v_total_tests, v_completed_tests
  from public.pts_tests
  where user_id = auth.uid();

  -- Next upcoming test
  select id, test_no, title, test_date
    into v_next_test
    from public.pts_tests
    where user_id = auth.uid()
      and not completed
      and test_date is not null
      and test_date >= v_today
    order by test_date asc, coalesce(start_time, '9999-12-31'::timestamptz) asc, created_at asc
    limit 1;

  -- Revision counts
  select
    count(*) filter (where tp.next_due < v_today)::int,
    count(*) filter (where tp.next_due = v_today)::int,
    count(*) filter (where tp.next_due > v_today and tp.next_due <= (v_today + interval '7 days'))::int
  into v_overdue_count, v_due_today_count, v_due_7_days_count
  from public.pts_topics tp
  join public.pts_tests t on t.id = tp.test_id
  where tp.user_id = auth.uid()
    and not t.completed
    and tp.done
    and tp.next_due is not null
    and tp.next_due <= (v_today + interval '7 days');

  return jsonb_build_object(
    'next_test_id', v_next_test.id,
    'next_test_no', v_next_test.test_no,
    'next_test_title', v_next_test.title,
    'next_test_date', v_next_test.test_date,
    'days_to_next_test', case when v_next_test.test_date is not null then (v_next_test.test_date - v_today) else null end,
    'overdue_count', v_overdue_count,
    'due_today_count', v_due_today_count,
    'due_7_days_count', v_due_7_days_count,
    'total_tests', v_total_tests,
    'completed_tests', v_completed_tests
  );
end;
$$;

-- ------------------------------------------------------------
-- PERMISSIONS & SCHEMA CACHE RELOAD
-- ------------------------------------------------------------
grant execute on function public.user_today() to authenticated, anon;
grant execute on function public.pts_gaps() to authenticated, anon;
grant execute on function public.revision_next_due(date, jsonb, int[]) to authenticated, anon;
grant execute on function public.pts_upsert_test(uuid, text, text, date, timestamptz, timestamptz, text[], text, numeric, boolean) to authenticated, anon;
grant execute on function public.pts_delete_test(uuid) to authenticated, anon;
grant execute on function public.pts_set_test_completed(uuid, boolean) to authenticated, anon;
grant execute on function public.pts_add_topic(uuid, text) to authenticated, anon;
grant execute on function public.pts_edit_topic(uuid, text) to authenticated, anon;
grant execute on function public.pts_delete_topic(uuid) to authenticated, anon;
grant execute on function public.pts_set_topic_done(uuid, boolean) to authenticated, anon;
grant execute on function public.pts_complete_revision(uuid) to authenticated, anon;
grant execute on function public.pts_undo_revision(uuid) to authenticated, anon;
grant execute on function public.pts_cards() to authenticated, anon;
grant execute on function public.pts_revisions_due() to authenticated, anon;
grant execute on function public.pts_dashboard() to authenticated, anon;

-- Notify PostgREST to immediately refresh its schema cache
notify pgrst, 'reload schema';

