-- Mindspace migration 0006: mark saves as done (progress on boards)
alter table public.resources add column done_at timestamptz;
