// Runs schema.sql in an in-memory Postgres and checks the security rules.
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import fs from 'node:fs'
import { seedPayload } from '../src/lib/defaults.js'
import { januaryPlan } from '../src/lib/january.js'
import * as P from '../src/lib/plan.js'

const db = new PGlite({ extensions: { pgcrypto } })
await db.exec(`
  create schema auth; create schema extensions;
  create table auth.users (id uuid primary key);
  create role anon; create role authenticated;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
  grant usage on schema auth, extensions, public to anon, authenticated;
  insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
`)
await db.exec(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))

await db.exec(fs.readFileSync(new URL('./002_plans.sql', import.meta.url), 'utf8'))

let fails = 0
const check = (name, ok) => { console.log(ok ? 'PASS' : 'FAIL', name); if (!ok) fails++ }
const as = async (user, session = 's1') => {
  await db.exec('reset role')
  await db.query(`select set_config('request.jwt.claims', $1, false)`,
    [JSON.stringify({ sub: `00000000-0000-0000-0000-00000000000${user}`, session_id: session })])
  await db.exec('set role authenticated')
}
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0]
const rejects = async (sql, p) => { try { await db.query(sql, p); return false } catch { return true } }

await as('a')
check('no writes before unlock', await rejects(`insert into daily_logs(log_date) values ('2027-01-01')`))
check('first PIN set', await one(`select set_first_pin('482913')`) === 'ok')
check('second first-PIN refused', await one(`select set_first_pin('000000')`) === 'exists')
check('PIN table not readable', await rejects('select * from app_pins'))
check('helper open_session not callable', await rejects('select open_session()'))
await db.query('select seed_defaults($1)', [seedPayload()])
await db.query('select seed_defaults($1)', [seedPayload()])
check('seed runs once', Number(await one('select count(*) from habits')) === 9)
await db.query(`insert into daily_logs(log_date, mood) values ('2027-01-01', 3)`)
await db.query(`insert into daily_logs(log_date, energy) values ('2027-01-01', 2) on conflict (user_id, log_date) do update set energy = excluded.energy`)
check('partial upsert keeps other fields', await one('select mood from daily_logs') === 3)

await as('a', 's2')
check('another device must enter PIN', Number(await one('select count(*) from daily_logs')) === 0)

await as('b')
await db.query(`select set_first_pin('1234')`)
check('user B cannot see user A', Number(await one('select count(*) from daily_logs')) === 0)
check('user B cannot write as A', await rejects(`insert into daily_logs(user_id, log_date) values ('00000000-0000-0000-0000-00000000000a','2027-02-01')`))

await as('a')
const backup = {}
for (const t of Object.keys(seedPayload()).concat('daily_logs'))
  backup[t] = (await db.query(`select * from ${t}`)).rows
await db.query('select restore_data($1)', [JSON.parse(JSON.stringify(backup))])
check('restore round trip', Number(await one('select count(*) from habits')) === 9 && await one('select energy from daily_logs') === 2)
check('bad restore refused', await rejects(`select restore_data('{}')`))
check('bad restore keeps data', Number(await one('select count(*) from habits')) === 9)
check('change PIN', await one(`select change_pin('482913','135790')`) === 'ok')
await db.query('select lock_app()')
check('locked app reads nothing', Number(await one('select count(*) from daily_logs')) === 0)
for (let i = 0; i < 4; i++) await db.query(`select unlock_app('999999')`)
check('5th wrong PIN locks', await one(`select unlock_app('999999')`) === 'locked')
check('right PIN also waits', await one(`select unlock_app('135790')`) === 'locked')
await db.exec('reset role; update app_pins set locked_until = null')
await as('a')
check('unlock after wait', await one(`select unlock_app('135790')`) === 'ok')
check('delete needs PIN', await one(`select delete_all_data('111111')`) === 'wrong')
check('delete all', await one(`select delete_all_data('135790')`) === 'ok' && Number(await one('select count(*) from habits')) === 0)
await db.exec('reset role; set role anon')
check('anonymous cannot read', await rejects('select * from daily_logs'))
check('anonymous cannot call unlock', await rejects(`select unlock_app('1234')`))
// ---------- My Plans ----------
await as('a')
await db.query('select seed_defaults($1)', [seedPayload()])
const TABLES = ['plans','plan_weeks','plan_tasks','daily_logs','habits','habit_entries','reviews']
const load = async () => { const d = {}; for (const t of TABLES) d[t] = (await db.query(`select to_jsonb(x) j from ${t} x`)).rows.map(r => r.j); return d }
const jan = P.normalise(januaryPlan(), '2027-01')
const v = P.validate(jan)
check('January plan is valid and complete', !v.errors.length && !v.warnings.length)
check('five weeks, 31 days', jan.weeks.length === 5 && jan.weeks.flatMap(w => w.days).length === 31)
const strength = jan.weeks.map(w => w.days.flatMap(d => d.tasks).filter(t => t.link === 'strength').length)
check('two workouts per full week', strength.join() === '2,2,2,2,1')
await db.query('select publish_plan($1, true)', [P.toRows(jan, await load())])
await db.query('select publish_plan($1, true)', [P.toRows(jan, await load())])
check('January added only once', Number(await one('select count(*) from plans')) === 1)
await db.query(`update plan_tasks set status = 'done', note = 'felt good' where task_date = '2027-01-01' and title = 'Eat breakfast'`)
const revised = structuredClone(jan); revised.weeks[0].days[0].tasks = revised.weeks[0].days[0].tasks.filter(t => t.title !== 'Eat breakfast')
await db.query('select publish_plan($1)', [P.toRows(revised, await load())])
check('old version kept', Number(await one('select count(*) from plans')) === 2 && Number(await one('select version from plans where is_current')) === 2)
check('finished task survives revision', await one(`select t.note from plan_tasks t join plans p on p.id = t.plan_id where p.is_current and t.title = 'Eat breakfast'`) === 'felt good')

await db.query(`insert into daily_logs(log_date, walk_minutes, meditation_done) values ('2027-01-01', 12, true)`)
let data = await load()
const day = P.currentTasks(data).filter(t => t.task_date === '2027-01-01')
check('tracker completes linked task', P.taskState(day.find(t => t.link === 'meditation'), data) === 'done' && P.taskState(day.find(t => t.link === 'walk'), data) === 'partial')
const sm = P.summary(data, '2027-01-01', '2027-01-07')
check('summary compares plan with real', sm.walkingMinutes.planned === 128 && sm.walkingMinutes.done === 12 && sm.strengthWorkouts.planned === 2)

const all = {}; for (const t of ['profiles','exercises','routines','habits','plans','plan_weeks','plan_tasks']) all[t] = (await db.query(`select to_jsonb(x) j from ${t} x`)).rows.map(r => r.j)
await db.query('select restore_data($1)', [all])
check('backup restores plan versions', Number(await one('select count(*) from plans')) === 2)
delete all.plans; delete all.plan_weeks; delete all.plan_tasks
await db.query('select restore_data($1)', [all])
check('older backup keeps plans', Number(await one('select count(*) from plans')) === 2)
await as('b')
await db.exec(`select unlock_app('1234')`)
check('user B sees no plans', Number(await one('select count(*) from plan_tasks')) === 0)
await as('a', 'other')
check('plans hidden without PIN', Number(await one('select count(*) from plans')) === 0)

const text = `Monthly objectives:
- Walk more
## Week 1
**Monday, February 1**
- [ ] 25-minute walk.
- [ ] 5-minute meditation.
February 2
- Rest day
Workout A:
- Chair squat: 2 x 10, rest 60 sec`
const r = P.readInput(text, '2027-02'), n = P.normalise(r.plan, '2027-02')
check('plain text import', n.weeks[0].days.length === 2 && n.weeks[0].days[0].date === '2027-02-01' && n.weeks[0].days[0].tasks[0].minutes === 25 && n.weeks[0].days[1].recovery && n.workouts[0].exercises[0].sets === 2)
check('missing dates warned', P.validate(n).warnings.some(w => w.includes('26 day')))
const dup = P.normalise({ weeks: [{ days: [{ date: '2027-02-01', tasks: ['a'] }, { date: '2027-02-01', tasks: ['b'] }] }] }, '2027-02')
check('duplicate date blocked', P.validate(dup).errors.some(e => e.includes('twice')))
const auto = P.normalise({ weeks: [{ days: [{ tasks: ['a'] }, { tasks: ['b'] }] }, { days: [{ tasks: ['c'] }] }] }, '2027-03')
check('dates assigned', auto.weeks[0].days[1].date === '2027-03-02' && auto.weeks[1].days[0].date === '2027-03-03')
check('bad date blocked', P.validate(P.normalise({ weeks: [{ days: [{ date: '2027-02-30', tasks: ['a'] }] }] }, '2027-02')).errors.length > 0)
const feb = P.normalise({ weeks: [{ days: [{ date: '2027-01-01', recovery: true, tasks: [{ title: 'Sit outside 10 min', type: 'evening' }] }] }] }, '2027-01')
check('evening and recovery understood', feb.weeks[0].days[0].tasks.map(t => t.type + '/' + t.link).join() === 'recovery/rest,mind/outdoors')
await as('a')
await db.exec(`select unlock_app('135790')`)
const rows = P.toRows(feb, await load())
check('no December days', !rows.plan_tasks.some(t => t.task_date < '2027-01-01'))
await db.exec('reset role')
const sql = fs.readFileSync(new URL('./003_remove_foundation.sql', import.meta.url), 'utf8')
await db.exec(`update plan_weeks set start_date = '2026-12-25', end_date = '2026-12-31' where number = 1`)
await db.exec(sql)
check('cleanup removes December weeks', Number(await one(`select count(*) from plan_weeks where end_date < '2027-01-01'`)) === 0 && Number(await one('select min(number) from plan_weeks')) === 1)
check('cleanup keeps a current plan', Number(await one('select count(*) from plans where is_current')) === 1)
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0)
