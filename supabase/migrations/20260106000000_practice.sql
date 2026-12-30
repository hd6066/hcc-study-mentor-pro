-- Practice and performance: per-exam scoring rules, question-wise answers. Additive only.
alter table public.exam_profiles add column if not exists marks_per_question numeric check (marks_per_question > 0);
alter table public.exam_profiles add column if not exists negative_fraction numeric check (negative_fraction >= 0 and negative_fraction <= 1);

alter table public.tests add column if not exists marks_per_question numeric check (marks_per_question > 0);
alter table public.tests add column if not exists total_questions int check (total_questions > 0);
alter table public.tests add column if not exists topic_id uuid references public.syllabus_topics(id) on delete set null;

alter table public.test_attempts add column if not exists client_id uuid not null default gen_random_uuid();
create unique index if not exists test_attempts_client_uq on public.test_attempts (user_id, client_id);

create table if not exists public.attempt_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  attempt_id uuid not null references public.test_attempts(id) on delete cascade,
  q_no int not null check (q_no between 1 and 300),
  topic_id uuid references public.syllabus_topics(id) on delete set null,
  result text not null check (result in ('correct','incorrect','skipped')),
  seconds int check (seconds >= 0),
  my_answer text, correct_answer text,
  created_at timestamptz not null default now(),
  unique (attempt_id, q_no)
);
create index if not exists attempt_questions_user_idx on public.attempt_questions (user_id);
create index if not exists attempt_questions_topic_idx on public.attempt_questions (user_id, topic_id);
alter table public.attempt_questions enable row level security;
create policy attempt_questions_sel on public.attempt_questions for select to authenticated using (user_id = (select auth.uid()));
create policy attempt_questions_ins on public.attempt_questions for insert to authenticated with check (user_id = (select auth.uid()));
create policy attempt_questions_upd on public.attempt_questions for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy attempt_questions_del on public.attempt_questions for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.attempt_questions to authenticated;
