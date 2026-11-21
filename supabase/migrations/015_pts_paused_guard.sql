-- ============================================================
-- Migration 015: PTS Paused Revisions Guard & Filters
-- File: supabase/migrations/015_pts_paused_guard.sql
-- ============================================================
-- Rule: An exam revision is paused when the exam is marked completed,
-- or when the exam date is before today in the user's timezone (public.user_today()).
-- Paused revisions must not appear in revisions due lists or due target counts,
-- and attempting to mark them done raises a clear explanatory message.
-- ============================================================

-- 1. Complete Revision Guard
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

  v_today := public.user_today();

  if v_test.completed or (v_test.test_date is not null and v_test.test_date < v_today) then
    raise exception 'This exam is over, so this revision is paused.';
  end if;

  if not v_topic.done or v_topic.done_on is null then
    raise exception 'Topic must be marked studied before completing revisions.';
  end if;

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

-- 2. Revisions Due: Excludes paused exams (completed or test_date < user_today())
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
        'test_date', t.test_date,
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
    and (t.test_date is null or t.test_date >= v_today)
    and tp.done
    and tp.next_due is not null
    and tp.next_due <= (v_today + interval '7 days');

  return v_result;
end;
$$;

-- 3. PTS Dashboard Summary: Excludes paused revisions from due targets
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

  -- Revision counts (excludes paused exams: completed or test_date < v_today)
  select
    count(*) filter (where tp.next_due < v_today)::int,
    count(*) filter (where tp.next_due = v_today)::int,
    count(*) filter (where tp.next_due > v_today and tp.next_due <= (v_today + interval '7 days'))::int
  into v_overdue_count, v_due_today_count, v_due_7_days_count
  from public.pts_topics tp
  join public.pts_tests t on t.id = tp.test_id
  where tp.user_id = auth.uid()
    and not t.completed
    and (t.test_date is null or t.test_date >= v_today)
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
-- PERMISSIONS
-- ------------------------------------------------------------
revoke execute on function public.pts_complete_revision(uuid) from public, anon;
revoke execute on function public.pts_revisions_due() from public, anon;
revoke execute on function public.pts_dashboard() from public, anon;

grant execute on function public.pts_complete_revision(uuid) to authenticated, service_role;
grant execute on function public.pts_revisions_due() to authenticated, service_role;
grant execute on function public.pts_dashboard() to authenticated, service_role;

-- Notify PostgREST to immediately refresh its schema cache
notify pgrst, 'reload schema';

