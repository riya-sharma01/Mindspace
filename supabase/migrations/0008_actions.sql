-- Mindspace migration 0008: next action and personal takeaway on every save
alter table public.resources add column if not exists next_action text, add column if not exists takeaway text;
alter table public.resources
  add constraint resources_next_action_len check (next_action is null or char_length(next_action) <= 300) not valid,
  add constraint resources_takeaway_len check (takeaway is null or char_length(takeaway) <= 1000) not valid;
create index if not exists resources_open_actions_idx on public.resources(owner_id, updated_at desc)
  where next_action is not null and done_at is null and status <> 'deleted';
