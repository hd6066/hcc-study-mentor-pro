-- Study session tracking: break time, timer mode and planned length. Additive only.
alter table public.study_sessions add column if not exists break_seconds int not null default 0 check (break_seconds >= 0);
alter table public.study_sessions add column if not exists mode text check (mode in ('stopwatch','countdown'));
alter table public.study_sessions add column if not exists planned_seconds int check (planned_seconds > 0);
alter table public.study_sessions drop constraint if exists study_sessions_duration_sane;
alter table public.study_sessions add constraint study_sessions_duration_sane check (duration_seconds is null or duration_seconds <= 86400);
