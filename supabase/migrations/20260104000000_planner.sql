-- Planner: weekly availability, preferred time blocks, exam priority, task origin and time block. Additive only.
alter table public.user_settings add column if not exists availability_minutes int[] check (availability_minutes is null or array_length(availability_minutes, 1) = 7);
alter table public.user_settings add column if not exists preferred_blocks text[] not null default '{}';
alter table public.exam_profiles add column if not exists priority smallint not null default 3 check (priority between 1 and 5);
alter table public.study_tasks add column if not exists origin text not null default 'planner' check (origin in ('planner','manual'));
alter table public.study_tasks add column if not exists time_block text check (time_block in ('morning','afternoon','evening','night'));
