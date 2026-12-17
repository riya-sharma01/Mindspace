-- Mindspace migration 0007: integrity, atomic saves, reminder claiming, aggregates (P0 hardening)

-- Limits on stored text (NOT VALID: enforced for new writes, existing rows are not rechecked)
alter table public.resources
  add constraint resources_url_len check (source_url is null or char_length(source_url) <= 2048) not valid,
  add constraint resources_desc_len check (description is null or char_length(description) <= 2000) not valid,
  add constraint resources_reason_len check (reason is null or char_length(reason) <= 500) not valid,
  add constraint resources_body_len check (body is null or char_length(body) <= 200000) not valid;

-- Reminder delivery bookkeeping
alter table public.resources add column if not exists reminder_attempts int not null default 0;
alter table public.resources add column if not exists reminder_claimed_at timestamptz;

-- Indexes
create index if not exists resources_owner_url_idx on public.resources(owner_id, source_url) where source_url is not null;
create index if not exists resource_tags_tag_idx on public.resource_tags(tag_id);
create index if not exists resources_due_idx on public.resources(remind_at) where remind_at is not null and reminded_at is null;

-- Child rows may not be re-pointed at someone else's parent on UPDATE
drop policy if exists files_upd on public.files;
create policy files_upd on public.files for update using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.resources r where r.id = resource_id and r.owner_id = auth.uid()));
drop policy if exists resource_tags_upd on public.resource_tags;
create policy resource_tags_upd on public.resource_tags for update using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.resources r where r.id = resource_id and r.owner_id = auth.uid())
              and exists (select 1 from public.tags t where t.id = tag_id and t.owner_id = auth.uid()));
drop policy if exists project_resources_upd on public.project_resources;
create policy project_resources_upd on public.project_resources for update using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
              and exists (select 1 from public.resources r where r.id = resource_id and r.owner_id = auth.uid()));

-- Atomic, idempotent save: the resource and its tags are written in ONE transaction.
-- Saving the same link again within 10 minutes returns the existing row (safe against double taps and retried requests).
create or replace function public.save_link(p_url text, p_title text, p_note text, p_tags text[], p_remind timestamptz)
returns table (id uuid, replayed boolean, previously_saved boolean)
language plpgsql security invoker set search_path = public as $$
declare uid uuid := auth.uid(); rid uuid; tid uuid; tname text; n int := 0; seen boolean;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_url is null or char_length(p_url) > 2048 or p_url !~* '^https?://' then raise exception 'invalid url' using errcode = '22023'; end if;
  select r.id into rid from public.resources r
    where r.owner_id = uid and r.source_url = p_url and r.status <> 'deleted' and r.created_at > now() - interval '10 minutes'
    order by r.created_at desc limit 1;
  if rid is not null then return query select rid, true, false; return; end if;
  select exists (select 1 from public.resources r where r.owner_id = uid and r.source_url = p_url and r.status <> 'deleted') into seen;
  insert into public.resources (owner_id, kind, title, source_url, description, status, remind_at)
    values (uid, 'link', left(coalesce(nullif(trim(p_title), ''), p_url), 300), p_url, nullif(left(trim(coalesce(p_note, '')), 2000), ''), 'active', p_remind)
    returning public.resources.id into rid;
  foreach tname in array coalesce(p_tags, '{}') loop
    tname := lower(trim(tname));
    continue when tname = '' or char_length(tname) > 60;
    exit when n >= 20;
    insert into public.tags (owner_id, name) values (uid, tname) on conflict (owner_id, name) do update set name = excluded.name returning public.tags.id into tid;
    insert into public.resource_tags (resource_id, tag_id, owner_id) values (rid, tid, uid) on conflict do nothing;
    n := n + 1;
  end loop;
  return query select rid, false, seen;
end $$;
revoke execute on function public.save_link(text, text, text, text[], timestamptz) from public, anon;
grant execute on function public.save_link(text, text, text, text[], timestamptz) to authenticated;

-- Reminder claiming for the scheduler: each due reminder is handed to exactly one worker at a time (no double sends),
-- at most 5 attempts, and an unfinished claim is retried after 5 minutes. Service role only.
create or replace function public.claim_due_reminders(p_limit int default 100)
returns table (id uuid, owner_id uuid, title text, reminder_attempts int)
language sql security definer set search_path = public as $$
  with due as (
    select r.id from public.resources r
    where r.remind_at is not null and r.remind_at <= now() and r.reminded_at is null and r.status <> 'deleted'
      and r.reminder_attempts < 5 and (r.reminder_claimed_at is null or r.reminder_claimed_at < now() - interval '5 minutes')
    order by r.remind_at limit greatest(1, least(p_limit, 500)) for update skip locked)
  update public.resources r set reminder_claimed_at = now() from due where r.id = due.id
  returning r.id, r.owner_id, r.title, r.reminder_attempts;
$$;
revoke all on function public.claim_due_reminders(int) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(int) to service_role;

-- Database-side counts (replace queries that silently stopped at fixed row limits)
create or replace function public.board_stats()
returns table (name text, total bigint, done bigint)
language sql stable security invoker set search_path = public as $$
  select t.name, count(*)::bigint, count(r.done_at)::bigint
  from public.resource_tags rt join public.tags t on t.id = rt.tag_id join public.resources r on r.id = rt.resource_id
  where r.status <> 'deleted' group by t.name order by count(*) desc, t.name;
$$;
create or replace function public.health_stats()
returns table (total bigint, inbox bigint, archived bigint, reminders bigint, untagged bigint)
language sql stable security invoker set search_path = public as $$
  select count(*) filter (where r.status <> 'deleted'),
         count(*) filter (where r.status = 'inbox'),
         count(*) filter (where r.status = 'archived'),
         count(*) filter (where r.status <> 'deleted' and r.remind_at is not null),
         count(*) filter (where r.status <> 'deleted' and not exists (select 1 from public.resource_tags x where x.resource_id = r.id))
  from public.resources r;
$$;
grant execute on function public.board_stats(), public.health_stats() to authenticated;
