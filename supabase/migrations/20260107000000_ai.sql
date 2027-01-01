-- AI mentor: usage monitoring, response cache and richer saved suggestions. Additive only.
-- Users can read their own usage but cannot write it: only the server function (service role) can, so limits cannot be bypassed.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  requests int not null default 0,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
create policy ai_usage_sel on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));
grant select on public.ai_usage to authenticated;

-- Cache of AI answers. No policy and no grant for users: the server function alone reads and writes it.
create table if not exists public.ai_cache (
  user_id uuid not null references auth.users(id) on delete cascade,
  cache_key text not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, cache_key)
);
alter table public.ai_cache enable row level security;

create or replace function public.ai_add_usage(p_user uuid, p_in int, p_out int) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.ai_usage as u (user_id, day, requests, input_tokens, output_tokens)
  values (p_user, current_date, 1, greatest(p_in, 0), greatest(p_out, 0))
  on conflict (user_id, day) do update set requests = u.requests + 1, input_tokens = u.input_tokens + greatest(p_in, 0), output_tokens = u.output_tokens + greatest(p_out, 0)
  returning u.requests into n;
  return n;
end $$;
revoke execute on function public.ai_add_usage(uuid, int, int) from public, anon, authenticated;
grant execute on function public.ai_add_usage(uuid, int, int) to service_role;

alter table public.ai_recommendations add column if not exists title text;
alter table public.ai_recommendations add column if not exists expected_outcome text;
alter table public.ai_recommendations add column if not exists confidence text check (confidence in ('high','medium','low'));
