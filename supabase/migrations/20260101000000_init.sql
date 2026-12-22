-- HCC Study: initial schema. Every table is private to its owner through RLS.
create domain public.topic_status as text
  check (value in ('not_started','in_progress','completed','needs_revision','mastered'));
create domain public.rating as smallint check (value between 1 and 5);

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('light','dark','system')),
  daily_study_minutes int not null default 240 check (daily_study_minutes between 0 and 1440),
  revision_intervals int[] not null default '{1,3,7,15,30}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.exam_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, code text not null, exam_date date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, code)
);

create table public.syllabus_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_profile_id uuid not null references public.exam_profiles(id) on delete restrict,
  label text not null,
  source text not null default 'manual' check (source in ('manual','pdf_import','preloaded')),
  source_note text, published_on date,
  verification text not null default 'unverified' check (verification in ('unverified','user_verified','official')),
  is_current boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index syllabus_one_current on public.syllabus_versions (exam_profile_id) where is_current;

create table public.syllabus_papers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version_id uuid not null references public.syllabus_versions(id) on delete restrict,
  title text not null, position int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.syllabus_units (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  paper_id uuid not null references public.syllabus_papers(id) on delete restrict,
  title text not null, position int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.syllabus_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  unit_id uuid not null references public.syllabus_units(id) on delete restrict,
  title text not null, position int not null default 0,
  status public.topic_status not null default 'not_started',
  confidence public.rating, planned_minutes int check (planned_minutes >= 0),
  common_key text, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.syllabus_subtopics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null references public.syllabus_topics(id) on delete restrict,
  title text not null, position int not null default 0,
  status public.topic_status not null default 'not_started',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.study_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_profile_id uuid references public.exam_profiles(id) on delete set null,
  kind text not null check (kind in ('daily','weekly')),
  target_minutes int not null check (target_minutes > 0),
  starts_on date not null default current_date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid references public.syllabus_topics(id) on delete restrict,
  task_type text not null check (task_type in ('new_topic','revision','practice','weak_topic','other')),
  planned_for date not null, planned_minutes int not null check (planned_minutes > 0),
  status text not null default 'pending' check (status in ('pending','done','missed','skipped')),
  reason text, reschedule_count int not null default 0, completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid not null default gen_random_uuid(),
  topic_id uuid references public.syllabus_topics(id) on delete restrict,
  task_id uuid references public.study_tasks(id) on delete set null,
  started_at timestamptz not null, ended_at timestamptz,
  duration_seconds int check (duration_seconds >= 0),
  source text not null default 'timer' check (source in ('timer','manual')),
  notes text, questions_solved int check (questions_solved >= 0),
  questions_correct int check (questions_correct >= 0), understanding public.rating,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at),
  unique (user_id, client_id)
);

-- Revision history is append-only: no update or delete policy exists.
create table public.revision_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid not null default gen_random_uuid(),
  topic_id uuid not null references public.syllabus_topics(id) on delete restrict,
  revised_at timestamptz not null default now(), revision_no int not null check (revision_no >= 1),
  duration_seconds int check (duration_seconds >= 0), recall public.rating,
  questions_total int check (questions_total >= 0), questions_correct int check (questions_correct >= 0),
  next_due_on date, created_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create table public.topic_mastery (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null references public.syllabus_topics(id) on delete cascade,
  confidence public.rating, accuracy numeric check (accuracy between 0 and 100),
  last_studied_at timestamptz, revision_count int not null default 0, next_revision_on date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, topic_id)
);

create table public.tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_profile_id uuid references public.exam_profiles(id) on delete set null,
  kind text not null check (kind in ('topic','unit','pyq','mock')),
  title text not null, taken_on date not null default current_date,
  total_marks numeric check (total_marks >= 0), negative_marking numeric not null default 0 check (negative_marking >= 0),
  source_note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.test_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  test_id uuid not null references public.tests(id) on delete cascade,
  score numeric, correct int check (correct >= 0), incorrect int check (incorrect >= 0),
  skipped int check (skipped >= 0), duration_seconds int check (duration_seconds >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.mistakes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid references public.syllabus_topics(id) on delete set null,
  attempt_id uuid references public.test_attempts(id) on delete set null,
  question_note text not null, my_answer text, correct_answer text, reason text,
  resolved boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.study_materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid references public.syllabus_topics(id) on delete set null,
  kind text not null check (kind in ('pdf','note','book','link','video')),
  title text not null, url text, storage_path text,
  tags text[] not null default '{}', is_favorite boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null, recommendation text not null, reason text not null,
  evidence jsonb not null default '{}', priority smallint check (priority between 1 and 5),
  suggested_minutes int check (suggested_minutes > 0),
  origin text not null check (origin in ('ai','rule')),
  status text not null default 'new' check (status in ('new','accepted','edited','dismissed')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  report_date date not null, data jsonb not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, report_date)
);
create table public.weekly_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start date not null, data jsonb not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, week_start)
);
create table public.sync_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entity text not null, entity_id uuid not null,
  op text not null check (op in ('insert','update','delete')), payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','done','conflict','failed')),
  attempts int not null default 0, last_error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- Query indexes
create index on public.syllabus_versions (user_id, exam_profile_id);
create index on public.syllabus_papers (version_id);
create index on public.syllabus_units (paper_id);
create index on public.syllabus_topics (unit_id);
create index on public.syllabus_topics (user_id, common_key);
create index on public.syllabus_subtopics (topic_id);
create index on public.study_tasks (user_id, planned_for, status);
create index on public.study_sessions (user_id, started_at desc);
create index on public.study_sessions (topic_id);
create index on public.revision_records (user_id, topic_id, revised_at desc);
create index on public.revision_records (user_id, next_due_on);
create index on public.test_attempts (test_id);
create index on public.mistakes (user_id, topic_id);
create index on public.study_materials (topic_id);

-- Row Level Security: owners only.
do $$
declare t text;
begin
  foreach t in array array['user_settings','exam_profiles','syllabus_versions','syllabus_papers',
    'syllabus_units','syllabus_topics','syllabus_subtopics','study_goals','study_tasks','study_sessions',
    'topic_mastery','tests','test_attempts','mistakes','study_materials','ai_recommendations',
    'daily_reports','weekly_reports','sync_queue'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create index on public.%I (user_id)', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_touch', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_sel', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t || '_ins', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || '_upd', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t || '_del', t);
  end loop;
end $$;

alter table public.revision_records enable row level security;
create index on public.revision_records (user_id);
create policy revision_records_sel on public.revision_records for select to authenticated using (user_id = (select auth.uid()));
create policy revision_records_ins on public.revision_records for insert to authenticated with check (user_id = (select auth.uid()));

alter table public.profiles enable row level security;
create trigger profiles_touch before update on public.profiles for each row execute function public.set_updated_at();
create policy profiles_sel on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_upd on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, split_part(new.email, '@', 1));
  insert into public.user_settings (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
