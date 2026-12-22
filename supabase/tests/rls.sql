-- Data isolation test. Run in the Supabase SQL editor. It rolls back and leaves no data.
begin;
insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'a@test.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'authenticated', 'authenticated', 'b@test.local');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
insert into public.exam_profiles (name, code) values ('Test exam', 'T1');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.exam_profiles) <> 0 then
    raise exception 'RLS FAIL: user B can read user A data';
  end if;
  begin
    insert into public.exam_profiles (user_id, name, code)
    values ('00000000-0000-0000-0000-0000000000a1', 'Evil', 'E1');
    raise exception 'RLS FAIL: user B inserted a row as user A';
  exception when insufficient_privilege then null;
  end;
  raise notice 'RLS OK: data is isolated per user';
end $$;
rollback;
