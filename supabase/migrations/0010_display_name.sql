-- Mindspace migration 0010: the name a person chooses (never derived from the email address)
alter table public.user_settings add column if not exists display_name text;
alter table public.user_settings add constraint user_settings_display_name_len check (display_name is null or char_length(display_name) between 1 and 40);
