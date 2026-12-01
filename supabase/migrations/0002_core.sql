-- Mindspace migration 0002: resources, files, projects, tags, storage (Phase 2)
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('file','link','snippet','note','idea')),
  title text not null check (char_length(title) between 1 and 300),
  description text,
  body text,
  source_url text,
  reason text,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  status text not null default 'inbox' check (status in ('inbox','active','useful','needs_review','archived','expired','deleted')),
  previous_status text,
  idea_status text check (idea_status in ('raw','exploring','developing','ready','implemented','abandoned')),
  review_date date,
  last_accessed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resources_owner_status_idx on public.resources(owner_id, status, created_at desc);
create index resources_owner_kind_idx on public.resources(owner_id, kind);

create table public.files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text,
  size_bytes bigint not null check (size_bytes > 0),
  sha256 text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index files_owner_hash_idx on public.files(owner_id, sha256);
create index files_resource_idx on public.files(resource_id);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  objectives text,
  status text not null default 'planning' check (status in ('planning','active','on_hold','completed','archived')),
  start_date date,
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_owner_idx on public.projects(owner_id, status);

-- Many-to-many: one resource can belong to many projects without copying the file.
create table public.project_resources (
  project_id uuid not null references public.projects(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (project_id, resource_id)
);
create index project_resources_resource_idx on public.project_resources(resource_id);

create table public.resource_tags (
  resource_id uuid not null references public.resources(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (resource_id, tag_id)
);

do $$ declare t text; begin
  foreach t in array array['resources','files','projects','project_resources','resource_tags'] loop
    execute format('create trigger %I_updated before update on public.%I for each row execute function public.set_updated_at()', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select using (owner_id = auth.uid())', t||'_sel', t);
    execute format('create policy %I on public.%I for update using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t||'_upd', t);
    execute format('create policy %I on public.%I for delete using (owner_id = auth.uid())', t||'_del', t);
  end loop;
end $$;

create policy resources_ins on public.resources for insert with check (owner_id = auth.uid());
create policy projects_ins on public.projects for insert with check (owner_id = auth.uid());
-- Child rows may only point at parents the user owns (the subselects are themselves filtered by RLS).
create policy files_ins on public.files for insert with check (
  owner_id = auth.uid() and exists (select 1 from public.resources r where r.id = resource_id and r.owner_id = auth.uid()));
create policy project_resources_ins on public.project_resources for insert with check (
  owner_id = auth.uid()
  and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  and exists (select 1 from public.resources r where r.id = resource_id and r.owner_id = auth.uid()));
create policy resource_tags_ins on public.resource_tags for insert with check (
  owner_id = auth.uid()
  and exists (select 1 from public.resources r where r.id = resource_id and r.owner_id = auth.uid())
  and exists (select 1 from public.tags t where t.id = tag_id and t.owner_id = auth.uid()));

-- Private storage bucket: 50 MB limit and a type allow-list enforced by the server, files namespaced by user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values (
  'resources', 'resources', false, 52428800,
  array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/plain','text/markdown','image/*','audio/*','video/*'])
on conflict (id) do nothing;

create policy resources_obj_select on storage.objects for select to authenticated
  using (bucket_id = 'resources' and (storage.foldername(name))[1] = auth.uid()::text);
create policy resources_obj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'resources' and (storage.foldername(name))[1] = auth.uid()::text);
create policy resources_obj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'resources' and (storage.foldername(name))[1] = auth.uid()::text);
