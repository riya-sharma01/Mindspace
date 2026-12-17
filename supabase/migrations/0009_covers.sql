-- Mindspace migration 0009: a chosen cover colour for saves without a picture
alter table public.resources add column if not exists cover_color text;
alter table public.resources add constraint resources_cover_color_chk check (cover_color is null or cover_color in ('sage','peach','lavender','sky','butter','rose'));
