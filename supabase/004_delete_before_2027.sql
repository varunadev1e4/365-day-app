-- OPTIONAL: permanently delete tracker records dated before 1 January 2027.
-- The app already hides them. This cannot be undone: download a backup first.
delete from daily_logs where log_date < '2027-01-01';
delete from habit_entries where log_date < '2027-01-01';
delete from workout_sessions where log_date < '2027-01-01';
delete from plan_tasks where task_date < '2027-01-01';
delete from plan_weeks where end_date < '2027-01-01';
-- Journal writing is kept. To delete it too, remove the two dashes:
-- delete from journal_entries where log_date < '2027-01-01';
