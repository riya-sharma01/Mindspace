-- Mindspace migration 0003: reminders and push subscriptions
alter table public.resources add column remind_at timestamptz, add column reminded_at timestamptz;
create index resources_remind_idx on public.resources(owner_id, remind_at) where remind_at is not null;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_subscriptions_owner_idx on public.push_subscriptions(owner_id);
create trigger push_subscriptions_updated before update on public.push_subscriptions for each row execute function public.set_updated_at();
alter table public.push_subscriptions enable row level security;
create policy push_own on public.push_subscriptions for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
