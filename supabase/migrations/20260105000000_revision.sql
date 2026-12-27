-- Revision engine: interval used, outcome, and a daily cap for the queue. Additive only.
-- Revision history stays append-only: there is still no update or delete policy on revision_records.
alter table public.revision_records add column if not exists interval_days int check (interval_days > 0);
alter table public.revision_records add column if not exists outcome text check (outcome in ('forgot','partial','good'));
alter table public.user_settings add column if not exists revision_daily_cap int not null default 8 check (revision_daily_cap between 1 and 50);
