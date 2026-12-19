-- Mindspace migration 0011: guest (anonymous) accounts with safe limits
create or replace function public.is_guest() returns boolean language sql stable as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
$$;

-- A guest can keep at most 25 saves.
create or replace function public.limit_guest_saves() returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if public.is_guest() and (select count(*) from public.resources r where r.owner_id = new.owner_id and r.status <> 'deleted') >= 25 then
    raise exception 'guest_limit';
  end if;
  return new;
end $$;
drop trigger if exists resources_guest_limit on public.resources;
create trigger resources_guest_limit before insert on public.resources for each row execute function public.limit_guest_saves();

-- Guests cannot upload files or pictures (no storage to clean up when their account is removed).
drop policy if exists resources_obj_insert on storage.objects;
create policy resources_obj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'resources' and (storage.foldername(name))[1] = auth.uid()::text and not public.is_guest());

-- Removes guest accounts (and, by cascade, all their data) older than p_days. Run it on a schedule, see README.
create or replace function public.cleanup_guests(p_days int default 14) returns int language plpgsql security definer set search_path = public, auth as $$
declare n int;
begin
  delete from auth.users where is_anonymous is true and created_at < now() - make_interval(days => p_days);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.cleanup_guests(int) from public, anon, authenticated;
-- schedule (needs the pg_cron extension): select cron.schedule('mindspace-cleanup-guests', '17 3 * * *', 'select public.cleanup_guests(14)');
