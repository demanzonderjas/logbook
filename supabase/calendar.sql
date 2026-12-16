-- ─────────────────────────────────────────────────────────────
-- Calendar feed. Run after schema.sql; safe to run again.
--
-- Each user can have one secret feed link. /api/calendar looks the
-- token up (with the server key) and returns that user's appointments
-- as an .ics file that Google Calendar, Apple Calendar etc. subscribe to.
-- Resetting gives a new token, so an old link stops working.
-- ─────────────────────────────────────────────────────────────

create table if not exists public.calendar_feeds (
  user_id    uuid        primary key references auth.users (id) on delete cascade,
  token      text        not null unique,
  tz         text        not null default 'UTC',       -- IANA zone the times are in, e.g. Europe/Amsterdam
  created_at timestamptz not null default now()
);
alter table public.calendar_feeds enable row level security;   -- no policies: no direct access

-- Return this user's feed token, creating it if needed (or replacing it
-- when p_reset). Also keeps the time zone current.
create or replace function public.calendar_feed_token(p_tz text, p_reset boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  tz  text := coalesce((select z.name from pg_catalog.pg_timezone_names z where z.name = p_tz limit 1), 'UTC');
  fresh text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  result text;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  insert into public.calendar_feeds as f (user_id, token, tz)
  values (uid, fresh, tz)
  on conflict (user_id) do update
    set tz = excluded.tz,
        token = case when p_reset then excluded.token else f.token end,
        created_at = case when p_reset then now() else f.created_at end
  returning token into result;
  return result;
end;
$$;

-- Turn the feed off: the link stops working.
create or replace function public.calendar_feed_off()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.calendar_feeds where user_id = (select auth.uid());
$$;

revoke all on function public.calendar_feed_token(text, boolean) from public, anon;
revoke all on function public.calendar_feed_off() from public, anon;
grant execute on function public.calendar_feed_token(text, boolean) to authenticated;
grant execute on function public.calendar_feed_off() to authenticated;
