-- ─────────────────────────────────────────────────────────────
-- Logbook schema. Paste into Supabase → SQL Editor → Run.
-- Safe to run again.
--
-- One table holds every record (projects, tasks, notes, day logs).
-- Row-level security means each signed-in user only ever sees and
-- changes their own rows.
-- ─────────────────────────────────────────────────────────────

create table if not exists public.records (
  user_id           uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  coll              text        not null,           -- 'projects' | 'tasks' | 'notes' | 'days'
  id                text        not null,
  data              jsonb,
  updated           bigint      not null,           -- client edit time (ms), used for last-write-wins
  deleted           boolean     not null default false,
  server_updated_at timestamptz not null default now(),  -- change cursor for pulling
  primary key (user_id, coll, id)
);

create index if not exists records_pull_idx on public.records (user_id, server_updated_at);

alter table public.records enable row level security;

drop policy if exists "Own records only" on public.records;
create policy "Own records only" on public.records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Upsert a batch of records; an older edit never overwrites a newer one.
create or replace function public.push_records(items jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.records as r (user_id, coll, id, data, updated, deleted)
  select auth.uid(), x.coll, x.id, x.data, x.updated, coalesce(x.deleted, false)
  from jsonb_to_recordset(items) as x(coll text, id text, data jsonb, updated bigint, deleted boolean)
  on conflict (user_id, coll, id) do update
    set data = excluded.data,
        updated = excluded.updated,
        deleted = excluded.deleted,
        server_updated_at = now()
    where r.updated <= excluded.updated;
$$;

revoke execute on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;

-- Live updates between devices
do $$
begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null;
end $$;
