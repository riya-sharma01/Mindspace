-- Mindspace migration 0005: manual connections between resources
create table public.resource_relationships (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  from_id uuid not null references public.resources(id) on delete cascade,
  to_id uuid not null references public.resources(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_id <> to_id),
  unique (from_id, to_id)
);
create index resource_relationships_to_idx on public.resource_relationships(to_id);
create trigger resource_relationships_updated before update on public.resource_relationships for each row execute function public.set_updated_at();
alter table public.resource_relationships enable row level security;
create policy rel_sel on public.resource_relationships for select using (owner_id = auth.uid());
create policy rel_del on public.resource_relationships for delete using (owner_id = auth.uid());
create policy rel_ins on public.resource_relationships for insert with check (
  owner_id = auth.uid()
  and exists (select 1 from public.resources r where r.id = from_id and r.owner_id = auth.uid())
  and exists (select 1 from public.resources r where r.id = to_id and r.owner_id = auth.uid()));
