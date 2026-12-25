-- Run once in Supabase > SQL Editor, AFTER deploying the new code.
-- Removes the 25-31 December foundation week from My Plans.

-- 1. The old built-in January plan (the app adds the new one by itself)
delete from plans where month = '2027-01-01' and title = 'January 2027: Foundation';

-- 2. Plans you imported: remove any December days and weeks
delete from plan_tasks where task_date < '2027-01-01';
delete from plan_weeks where end_date < '2027-01-01';
update plan_weeks w set number = r.n
  from (select id, row_number() over (partition by plan_id order by start_date) as n from plan_weeks) r
  where r.id = w.id and w.number <> r.n;
update plans set workouts = coalesce((select jsonb_agg(x) from jsonb_array_elements(workouts) x
  where x->>'name' not like 'Foundation %'), '[]') where month = '2027-01-01';

-- 3. Keep one version marked "current"
update plans p set is_current = true
  where not exists (select 1 from plans c where c.user_id = p.user_id and c.month = p.month and c.is_current)
    and p.version = (select max(version) from plans m where m.user_id = p.user_id and m.month = p.month);

-- OPTIONAL: also remove what you logged in the daily tracker and habits on those days.
-- This cannot be undone. Remove the two dashes to use it.
-- delete from daily_logs where log_date between '2026-12-25' and '2026-12-31';
-- delete from habit_entries where log_date between '2026-12-25' and '2026-12-31';
-- delete from workout_sessions where log_date between '2026-12-25' and '2026-12-31';
