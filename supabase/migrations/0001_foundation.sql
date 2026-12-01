-- Mindspace migration 0001: foundation (Phase 1)
-- Later phases add resources, files, notes, tasks, etc. as separate migrations.
create extension if not exists pgcrypto;
create extension if not exists vector;

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- Workspaces: individual now, team-ready later (owner_id + future members table).
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'My Mindspace',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workspaces_owner_idx on public.workspaces(owner_id);

create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ai_enabled boolean not null default true,
  review_cadence text not null default 'weekly' check (review_cadence in ('weekly','monthly')),
  intended_use text[] not null default '{}',
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.device_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  device_name text not null,
  device_type text not null default 'unknown' check (device_type in ('phone','tablet','laptop','desktop','unknown')),
  last_active_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index device_sessions_owner_idx on public.device_sessions(owner_id);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  entity_type text,
  entity_id uuid,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index activity_logs_owner_created_idx on public.activity_logs(owner_id, created_at desc);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, name)
);

do $$ declare t text; begin
  foreach t in array array['workspaces','user_settings','device_sessions','activity_logs','tags'] loop
    execute format('create trigger %I_updated before update on public.%I for each row execute function public.set_updated_at()', t, t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Row-level security: a user can only touch rows they own.
create policy ws_own on public.workspaces for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy settings_own on public.user_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy devices_own on public.device_sessions for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy logs_read on public.activity_logs for select using (owner_id = auth.uid());
create policy logs_insert on public.activity_logs for insert with check (owner_id = auth.uid());  -- append-only: no update/delete policy
create policy tags_own on public.tags for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- New account: create settings row and default workspace.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_settings(user_id) values (new.id);
  insert into public.workspaces(owner_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
