-- Hindi names and subject-area links. Additive only: existing rows are untouched.
alter table public.exam_profiles add column if not exists name_hi text;
alter table public.syllabus_papers add column if not exists title_hi text;
alter table public.syllabus_units add column if not exists title_hi text;
alter table public.syllabus_units add column if not exists area_keys text[] not null default '{}';
alter table public.syllabus_topics add column if not exists title_hi text;
alter table public.syllabus_subtopics add column if not exists title_hi text;
create index if not exists syllabus_units_area_keys_idx on public.syllabus_units using gin (area_keys);
