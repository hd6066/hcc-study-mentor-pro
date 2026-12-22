-- Development seed: only the two exam profiles, for the oldest account.
-- No syllabus topics are invented here; import the official PDF in the app (Phase 3).
insert into public.exam_profiles (user_id, name, code)
select u.id, v.name, v.code
from (select id from auth.users order by created_at limit 1) u
cross join (values
  ('RPSC Assistant Professor Mathematics', 'RPSC-AP-MATH'),
  ('UGC NET Mathematics', 'UGC-NET-MATH')
) as v(name, code)
on conflict (user_id, code) do nothing;
