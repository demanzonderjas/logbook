-- ─────────────────────────────────────────────────────────────
-- Server push for reminders. Run after schema.sql; safe to run again.
--
-- Once a minute (pg_cron) the database looks for timed to-dos whose
-- reminder is due, records each one as sent (so it never goes out
-- twice), and hands the batch to /api/send-reminders on Vercel, which
-- delivers them as Apple push notifications (pg_net).
--
-- Times in tasks are local ("2026-12-15" + "14:30"); each device
-- reports its time zone, and the most recent one is used.
--
-- One-time setup outside this file (see README):
--   select vault.create_secret('<random>', 'logbook_push_secret');
--   (the same value as REMINDER_PUSH_SECRET on Vercel)
-- ─────────────────────────────────────────────────────────────

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- Phones that want reminders. Only reachable through the functions below.
create table if not exists public.devices (
  token      text        primary key,                  -- APNs device token (hex)
  user_id    uuid        not null references auth.users (id) on delete cascade,
  env        text        not null default 'production' check (env in ('production', 'sandbox')),
  tz         text        not null default 'UTC',       -- IANA zone, e.g. Europe/Amsterdam
  updated_at timestamptz not null default now()
);
create index if not exists devices_user_idx on public.devices (user_id, updated_at desc);
alter table public.devices enable row level security;   -- no policies: no direct access

-- Every reminder that went out, so each fires exactly once.
-- Changing a task's time gives a new fire_at, so it reminds again.
create table if not exists public.reminders_sent (
  user_id uuid        not null references auth.users (id) on delete cascade,
  task_id text        not null,
  fire_at timestamptz not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, task_id, fire_at)
);
alter table public.reminders_sent enable row level security;

-- ── Called by the app ───────────────────────────────────────

-- Register (or refresh) this phone. Returns whether the server sends
-- reminders, so the app knows it can stop scheduling its own.
create or replace function public.register_device(p_token text, p_tz text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_token is null or p_token !~ '^[0-9a-fA-F]{32,512}$' then raise exception 'Invalid device token'; end if;
  insert into public.devices (token, user_id, tz, updated_at)
  values (lower(p_token), uid,
          coalesce((select z.name from pg_catalog.pg_timezone_names z where z.name = p_tz limit 1), 'UTC'),
          now())
  on conflict (token) do update
    set user_id = excluded.user_id, tz = excluded.tz, updated_at = now();
  return exists (select 1 from cron.job where jobname = 'logbook-reminders' and active);
end $$;

create or replace function public.unregister_device(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.devices where token = lower(p_token) and user_id = auth.uid();
$$;

revoke execute on function public.register_device(text, text) from public, anon;
revoke execute on function public.unregister_device(text) from public, anon;
grant execute on function public.register_device(text, text) to authenticated;
grant execute on function public.unregister_device(text) to authenticated;

-- ── Server side only ────────────────────────────────────────

-- '2026-12-15' + '14:30' → timestamp, or null for anything malformed.
create or replace function public.local_ts(d text, t text)
returns timestamp
language plpgsql
stable
set search_path = ''
as $$
begin
  return (d || ' ' || t)::timestamp;
exception when others then
  return null;
end $$;

-- "In 15 minutes · 14:30", worked out from the actual time left.
create or replace function public.reminder_text(p_at timestamptz, p_hhmm text, p_tz text)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when x.m <= 0 then 'Now · ' || p_hhmm
    when x.m < 60 then 'In ' || x.m || case when x.m = 1 then ' minute' else ' minutes' end || ' · ' || p_hhmm
    when (p_at at time zone p_tz)::date > (now() at time zone p_tz)::date then 'Tomorrow at ' || p_hhmm
    else 'In ' || round(x.m / 60.0)::int || case when round(x.m / 60.0) = 1 then ' hour' else ' hours' end || ' · ' || p_hhmm
  end
  from (select round(extract(epoch from p_at - now()) / 60)::int as m) x;
$$;

-- Reminders due now, marked as sent in the same step. One row per phone.
create or replace function public.claim_due_reminders()
returns table (token text, env text, task_id text, title text, body text)
language sql
security definer
set search_path = ''
as $$
  with tz as (
    select distinct on (d.user_id) d.user_id, d.tz
    from public.devices d
    order by d.user_id, d.updated_at desc
  ),
  tasks as (
    select r.user_id,
           r.id as task_id,
           coalesce(nullif(r.data->>'title', ''), 'Reminder') as title,
           r.data->>'time' as hhmm,
           tz.tz,
           public.local_ts(r.data->>'due', r.data->>'time') at time zone tz.tz as at,
           case when r.data->>'remind' ~ '^\d{1,5}$' then (r.data->>'remind')::int end as remind
    from public.records r
    join tz on tz.user_id = r.user_id
    where r.coll = 'tasks'
      and not r.deleted
      and coalesce(r.data->>'done', 'false') <> 'true'
      and r.data->>'due' between to_char(now() at time zone tz.tz - interval '1 day', 'YYYY-MM-DD')
                             and to_char(now() at time zone tz.tz + interval '2 days', 'YYYY-MM-DD')
  ),
  due as (
    select t.*, t.at - make_interval(mins => t.remind) as fire_at
    from tasks t
    where t.at is not null
      and t.remind is not null
      and t.at - make_interval(mins => t.remind) <= now()
      and t.at - make_interval(mins => t.remind) > now() - interval '10 minutes'  -- catch up after a hiccup
      and t.at > now() - interval '2 minutes'                                       -- but never for the past
  ),
  claimed as (
    insert into public.reminders_sent (user_id, task_id, fire_at)
    select due.user_id, due.task_id, due.fire_at from due
    on conflict do nothing
    returning user_id, task_id, fire_at
  )
  select d.token, d.env, due.task_id, due.title, public.reminder_text(due.at, due.hhmm, due.tz)
  from claimed
  join due on due.user_id = claimed.user_id and due.task_id = claimed.task_id and due.fire_at = claimed.fire_at
  join public.devices d on d.user_id = claimed.user_id;
$$;

-- Run by pg_cron every minute.
create or replace function public.dispatch_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  secret text;
  batch  jsonb;
begin
  delete from public.reminders_sent where fire_at < now() - interval '30 days';

  select s.decrypted_secret into secret from vault.decrypted_secrets s where s.name = 'logbook_push_secret';
  if secret is null then
    raise warning 'logbook_push_secret is not set; reminders wait';
    return;  -- nothing claimed, so nothing is lost
  end if;

  select jsonb_agg(to_jsonb(c)) into batch from public.claim_due_reminders() c;
  if batch is null then return; end if;

  -- Sent by pg_net after this transaction commits.
  perform net.http_post(
    url := 'https://logbook.puzzel.org/api/send-reminders',
    body := jsonb_build_object('reminders', batch),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret),
    timeout_milliseconds := 15000
  );
end $$;

revoke execute on function public.local_ts(text, text) from public, anon, authenticated;
revoke execute on function public.reminder_text(timestamptz, text, text) from public, anon, authenticated;
revoke execute on function public.claim_due_reminders() from public, anon, authenticated;
revoke execute on function public.dispatch_reminders() from public, anon, authenticated;

select cron.schedule('logbook-reminders', '* * * * *', 'select public.dispatch_reminders()');
