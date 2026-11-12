-- ============================================================
-- Proposed SQL for Google Calendar Sync
-- File: scratchpad/proposed-sql.sql
-- ============================================================

-- 1. Table to store Google Calendar OAuth connections and refresh tokens server-side
create table if not exists public.calendar_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  google_email text,
  refresh_token text not null,
  status text check (status in ('connected', 'needs_reconnect')) default 'connected',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.calendar_connections enable row level security;

-- Revoke all table access from anon and authenticated clients.
-- Writes are performed exclusively by server routes using the service role.
drop policy if exists "calendar_connections_service_only" on public.calendar_connections;
revoke all on public.calendar_connections from anon, authenticated;

-- 2. Ensure classes table has calendar_event_id and sync_to_calendar columns
alter table public.classes
  add column if not exists calendar_event_id text,
  add column if not exists sync_to_calendar boolean default false;

-- Create index for fast lookup of synced calendar events
create index if not exists classes_calendar_event_id_idx
  on public.classes(calendar_event_id)
  where calendar_event_id is not null;

-- 3. Function to get calendar connection status without exposing refresh_token to the client
create or replace function public.calendar_status()
returns table (
  connected boolean,
  status text,
  google_email text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    case when c.refresh_token is not null and length(trim(c.refresh_token)) > 0 then true else false end as connected,
    c.status,
    c.google_email as google_email
  from public.calendar_connections c
  where c.user_id = auth.uid()
  limit 1;

  if not found then
    return query select false as connected, null::text as status, null::text as google_email;
  end if;
end;
$$;

grant execute on function public.calendar_status() to authenticated;
