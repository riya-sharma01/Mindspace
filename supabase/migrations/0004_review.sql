-- Mindspace migration 0004: "not now" support for Forgotten Treasures
alter table public.resources add column dismissed_until timestamptz;
