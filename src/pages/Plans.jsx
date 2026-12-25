import { useState } from 'react'
import { useStore, save, remove, saveLog, publishPlan } from '../lib/store.js'
import * as U from '../lib/util.js'
import * as P from '../lib/plan.js'
import { toIcs } from '../lib/ics.js'
import { Card, Field, Input, Num, Bar, Tabs, Empty } from '../ui/kit.jsx'

const AREAS = { morning: '🌅 Morning routine', strength: '💪 Strength', mind: '🌙 Mind and evening', recovery: '😌 Recovery' }
const TRACKED = { walk: 'walking minutes', pranayama: 'pranayama', meditation: 'meditation', strength: 'strength', journal: 'journaling', outdoors: 'time outdoors', social: 'social', reading: 'Reading habit', reflection: 'reflection', rest: 'rest day' }

// Ticking writes into the daily tracker, so nothing is typed twice.
function mark(t, data, done) {
  const d = t.task_date, log = data.daily_logs.find(l => l.log_date === d) || {}
  const h = t.link === 'reading' && P.readingHabit(data)
  save('plan_tasks', { ...t, status: done ? 'done' : 'pending', skip_reason: null })
  if (h) return save('habit_entries', { habit_id: h.id, log_date: d, status: done ? 'done' : 'none' })
  const patch = {
    walk: { walk_minutes: done ? Math.max(log.walk_minutes || 0, t.minutes || 20) : null },
    pranayama: { pranayama_done: done, ...(done && !log.pranayama_minutes && { pranayama_minutes: t.minutes }) },
    meditation: { meditation_done: done, ...(done && !log.meditation_minutes && { meditation_minutes: t.minutes }) },
    strength: { strength_done: done }, journal: { journal_done: done }, social: { social_done: done }, rest: { rest_day: done },
    outdoors: { outdoor_minutes: done ? log.outdoor_minutes || t.minutes || 20 : null },
  }[t.link]
  if (patch) saveLog(d, patch)
}

// The exercises inside a strength task, taken from the same plan
function Exercises({ t, data }) {
  const text = (t.title + ' ' + (t.details || '')).toLowerCase()
  const workout = [...(data.plans.find(p => p.id === t.plan_id)?.workouts || [])]
    .sort((a, b) => b.name.length - a.name.length).find(w => text.includes(w.name.toLowerCase()))
  if (!workout?.exercises?.length) return <p className="hint">No exercise list in this plan for this workout.</p>
  return <details className="mini" open>
    <summary><b>{workout.name}: {workout.exercises.length} exercises</b></summary>
    <ol className="exercises">{workout.exercises.map((e, i) => <li key={i}>
      <b>{e.name}</b>
      <span>{[e.sets && `${e.sets} set${e.sets > 1 ? 's' : ''}`, e.reps && `× ${e.reps}`, e.rest && e.rest !== '-' && `· rest ${e.rest}`].filter(Boolean).join(' ')}</span>
      {(e.instructions || e.care) && <details><summary>How to do it</summary><p>{e.instructions}</p>{e.care && <p className="hint">⚠️ {e.care}</p>}</details>}
    </li>)}</ol>
    <p className="hint">Stop for sharp pain, chest pain or dizziness.</p>
    {t.task_date <= U.today() && <a className="btn small" href={'#/history/log/' + t.task_date}>Log sets and reps</a>}
  </details>
}

function Task({ t, data }) {
  const [open, setOpen] = useState(false), [reason, setReason] = useState('')
  const state = P.taskState(t, data), future = t.task_date > U.today()
  const log = data.daily_logs.find(l => l.log_date === t.task_date)
  const done = state === 'done'
  return <li className={`task ${state}`}>
    <div className="task-line">
      <button className="tickbox" role="checkbox" aria-checked={done} aria-label={t.title} disabled={future || state === 'skipped'} onClick={() => mark(t, data, !done)}>{done ? '✓' : state === 'skipped' ? '↷' : state === 'partial' ? '½' : ''}</button>
      <span className="task-title">{t.title}{state === 'partial' && <small> ({log.walk_minutes} of {t.minutes} min)</small>}
        {state === 'skipped' && <small> skipped{t.skip_reason && `: ${t.skip_reason}`}</small>}{t.note && <small> 📝 {t.note}</small>}</span>
      <button className="link" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`More for ${t.title}`}>{open ? 'Close' : '•••'}</button>
    </div>
    {t.area === 'strength' && <Exercises t={t} data={data} />}
    {open && <div className="mini">
      {t.details && <p>{t.details}</p>}
      {t.link && <p className="hint">Linked to your daily tracker: {TRACKED[t.link]}.</p>}
      {t.link === 'reflection' && <Field label="Reflection (saved in daily tracker)"><Input area disabled={future} value={log?.reflection} onSave={v => saveLog(t.task_date, { reflection: v })} /></Field>}
      <Field label="Edit task"><Input value={t.title} onSave={v => v && save('plan_tasks', { ...t, title: v })} /></Field>
      {t.minutes != null && <Field label="Target minutes"><Num min="1" max="1440" value={t.minutes} onSave={v => save('plan_tasks', { ...t, minutes: v })} /></Field>}
      <Field label="My note"><Input area value={t.note} onSave={v => save('plan_tasks', { ...t, note: v })} /></Field>
      {state === 'skipped' ? <button className="btn small" onClick={() => save('plan_tasks', { ...t, status: 'pending', skip_reason: null })}>Undo skip</button>
        : <div className="row"><input placeholder="Reason (optional)" aria-label="Skip reason" value={reason} onChange={e => setReason(e.target.value)} /><button className="btn small" onClick={() => save('plan_tasks', { ...t, status: 'skipped', skip_reason: reason.trim() || null })}>Skip task</button></div>}
      <button className="link" onClick={() => confirm('Remove this task from the plan?') && remove('plan_tasks', t)}>Remove task</button>
    </div>}
  </li>
}

function TaskList({ tasks, data }) {
  return Object.entries(AREAS).map(([area, label]) => {
    const list = tasks.filter(t => t.area === area).sort((a, b) => a.position - b.position)
    return list.length ? <div key={area}><p className="label">{label}</p><ul className="tasks">{list.map(t => <Task key={t.id} t={t} data={data} />)}</ul></div> : null
  })
}

// Today's plan, shown on the dashboard and the daily page
export function DayPlan({ date }) {
  const { data } = useStore()
  const tasks = P.currentTasks(data).filter(t => t.task_date === date)
  if (!tasks.length) return null
  const p = P.progress(tasks, data)
  return <Card title={date === U.today() ? "🗺️ Today's plan" : '🗺️ Plan for this day'} color="tint-yellow" right={<a className="btn small" href="#/plans">All plans</a>}>
    <Bar label={`${p.done} of ${p.total} done`} value={p.pct} />
    <TaskList tasks={tasks} data={data} />
  </Card>
}

function copy(text, say) {
  navigator.clipboard?.writeText(text).then(() => say('Copied ✓'), () => say('Select the text below and copy it.')) ?? say('Select the text below and copy it.')
}
function Export({ from, to, month }) {
  const { data } = useStore()
  const [kind, setKind] = useState('text'), [notes, setNotes] = useState(true), [msg, setMsg] = useState('')
  const s = P.summary(data, from, to, notes)
  const out = kind === 'json' ? JSON.stringify(s, null, 2) : kind === 'ai' ? P.aiPrompt(month, s) : P.summaryText(s)
  return <Card title="📤 Share with your AI" color="tint-blue">
    <Tabs value={kind} onChange={k => { setKind(k); setMsg('') }} items={[['text','Summary'],['json','JSON'],['ai','Ask for next plan']]} />
    <label className="ms"><input type="checkbox" checked={notes} onChange={e => setNotes(e.target.checked)} /><span>Include my notes, pain notes and reflections</span></label>
    <p className="hint">Journal entries are never included. Read the text before you share it.</p>
    <textarea rows={9} readOnly value={out} aria-label="Summary to copy" onFocus={e => e.target.select()} />
    <button className="btn pink" onClick={() => copy(out, setMsg)}>Copy</button> <span role="status">{msg}</span>
  </Card>
}

// One date only: its tasks, checkboxes and progress
function Day({ date, plan, filter = 'all' }) {
  const { data } = useStore()
  const [text, setText] = useState('')
  const t = U.today(), logs = U.logMap(data)
  const day = P.currentTasks(data).filter(x => x.task_date === date)
  const tasks = plan ? data.plan_tasks.filter(x => x.plan_id === plan.id && x.task_date === date) : day
  const owner = plan || data.plans.find(p => p.is_current && p.id === tasks[0]?.plan_id) || data.plans.find(p => p.is_current && P.monthKey(p.month) === (date < U.YEAR_START ? '2027-01' : date.slice(0, 7)))
  const p = P.progress(tasks, data)
  const shown = tasks.filter(x => filter === 'all' || (filter === 'pending' ? ['pending','partial'].includes(P.taskState(x, data, logs)) : P.taskState(x, data, logs) === filter))
  const submit = e => { e.preventDefault(); const title = text.trim(); if (!title) return
    const [area, link] = P.guess(title), mins = title.match(/(\d+)\s*-?\s*min/i)
    save('plan_tasks', { plan_id: owner.id, task_date: date, position: 50 + tasks.length, title, area, link: tasks.some(x => x.link === link) ? null : link, minutes: mins ? +mins[1] : null, status: 'pending' })
    setText('') }
  return <Card className={date === t ? 'now-day' : ''} title={(date === t ? 'Today, ' : '') + U.fmt(date, { weekday: 'short', day: 'numeric', month: 'short' })}>
    {tasks.length > 0 && <Bar label={`${p.done} of ${p.total} done`} value={p.pct} />}
    {tasks.some(x => x.link === 'rest') && <span className="pill alt">Recovery day</span>}
    {date > t && <p className="hint">You can tick these when the day comes.</p>}
    <TaskList tasks={shown} data={data} />
    {!shown.length && <Empty>{tasks.length ? 'No tasks in this list.' : 'No plan for this date.'}</Empty>}
    {owner && <form className="row" onSubmit={submit}><input placeholder="Add a task" aria-label={`Add a task on ${date}`} value={text} onChange={e => setText(e.target.value)} /><button className="btn small">Add</button></form>}
    {date <= t && <a className="link" href={'#/daily/' + date}>Open daily tracker</a>}
  </Card>
}

// "Today" follows the date on your phone or computer
function TodayView({ date }) {
  const { data } = useStore()
  const t = U.today()
  const planned = [...new Set(P.currentTasks(data).map(x => x.task_date))].sort()
  const d = /^\d{4}-\d\d-\d\d$/.test(date || '') ? date : t
  const go = x => { location.hash = x === t ? '#/plans' : '#/plans/today/' + x }
  const next = planned.find(x => x > d)
  return <>
    <div className="monthnav">
      <button className="btn" onClick={() => go(U.addDays(d, -1))} aria-label="Previous day">←</button>
      <input type="date" value={d} onChange={e => e.target.value && go(e.target.value)} aria-label="Pick a date" />
      <button className="btn" onClick={() => go(U.addDays(d, 1))} aria-label="Next day">→</button>
    </div>
    {d !== t && <button className="btn small yellow" onClick={() => go(t)}>Back to today</button>}
    <Day key={d} date={d} />
    {!planned.includes(d) && next && <button className="btn" onClick={() => go(next)}>Go to next planned day: {U.fmt(next)}</button>}
  </>
}

function CalendarButton() {
  const { data } = useStore()
  const [time, setTime] = useState('06:30'), [msg, setMsg] = useState('')
  const tasks = P.currentTasks(data).filter(x => x.task_date >= U.today() && x.status === 'pending')
  const make = () => {
    const link = location.protocol.startsWith('http') ? location.origin + location.pathname : ''
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toIcs(tasks, time, link)], { type: 'text/calendar' }))
    a.download = 'my365-plan.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    setMsg('Downloaded. Open the file to add it to your calendar.')
  }
  return <Card title="📅 Phone calendar" color="tint-blue">
    <p>One event for each coming day, with a reminder. Ticks stay in this app.</p>
    <div className="row"><Field label="Reminder time"><input type="time" value={time} onChange={e => e.target.value && setTime(e.target.value)} /></Field>
      <button className="btn pink" disabled={!tasks.length} onClick={make}>Add to calendar</button></div>
    <p className="hint" role="status">{msg || 'Do this once after you publish a new month. Importing again may make copies.'}</p>
  </Card>
}

function Week({ id }) {
  const { data } = useStore()
  const [filter, setFilter] = useState('all'), [pick, setPick] = useState(null)
  const w = data.plan_weeks.find(x => x.id === id)
  if (!w) return <Empty>Week not found. <a href="#/plans">Back to My Plans</a></Empty>
  const plan = data.plans.find(p => p.id === w.plan_id), t = U.today()
  const tasks = data.plan_tasks.filter(x => x.plan_id === plan.id && x.task_date >= w.start_date && x.task_date <= w.end_date)
  const days = U.range(w.start_date, w.end_date), total = P.progress(tasks, data), logs = U.logMap(data), s = P.summary(data, w.start_date, w.end_date)
  const walks = tasks.filter(x => x.link === 'walk').map(x => x.minutes).filter(Boolean)
  const workoutNames = [...new Set(tasks.filter(x => x.area === 'strength').map(x => x.title))]
  const workouts = plan.workouts.filter(k => tasks.some(x => x.area === 'strength' && (x.title + ' ' + (x.details || '')).toLowerCase().includes(k.name.toLowerCase())))
  const routine = [...new Set(tasks.filter(x => x.area === 'morning').map(x => x.title.replace(/^\d+-minute walk.*/i, 'Walk')))]
  const mental = [...new Set(tasks.filter(x => x.area === 'mind').map(x => x.title))]
  const recovery = [...new Set(tasks.filter(x => x.link === 'rest').map(x => x.task_date))]
  const sel = pick || (days.includes(t) ? t : days[0])

  return <>
    <a className="btn small" href="#/plans/weeks">← All weeks</a>
    <Card color="yellow"><h1>{w.name}</h1><p><b>{U.fmt(w.start_date)} – {U.fmt(w.end_date, { day: 'numeric', month: 'short', year: 'numeric' })}</b>{!plan.is_current && <span className="pill">old version</span>}</p>
      {w.end_date < U.YEAR_START && <p>Foundation days. They are not counted in your 365 days.</p>}
      <Bar label={`Week progress: ${total.done} of ${total.total} tasks`} value={total.pct} /></Card>
    <Tabs value={filter} onChange={setFilter} items={[['all','All'],['pending','Pending'],['done','Completed'],['skipped','Skipped']]} />
    <div className="daychips" role="group" aria-label="Choose a day">{days.map(d => { const pr = P.progress(tasks.filter(x => x.task_date === d), data)
      return <button key={d} className={`${d === sel ? 'on' : ''} ${d === t ? 'now' : ''}`} aria-pressed={d === sel} onClick={() => setPick(d)}>
        <span>{U.fmt(d, { weekday: 'short' })}</span><b>{+d.slice(8)}</b><small>{pr.total ? `${pr.done}/${pr.total}` : '–'}</small></button> })}</div>
    <Day key={sel} date={sel} plan={plan} filter={filter} />
    <div className="cols">
      <Card title="🎯 Objectives" color="tint-pink"><ul>{w.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul></Card>
      <Card title="🚶 Targets" color="tint-blue">
        <p><b>Walking:</b> {walks.length ? `${[...new Set([Math.min(...walks), Math.max(...walks)])].join('–')} min a day, ${s.walkingMinutes.planned} min in total` : 'none planned'}</p>
        <p><b>Strength:</b> {workoutNames.map(x => x.replace(/^Strength:\s*/i, '')).join(', ') || 'none planned'}</p>
        <p><b>Recovery days:</b> {recovery.map(d => U.fmt(d, { weekday: 'short', day: 'numeric' })).join(', ') || 'none marked'}. Days without strength work also rest your muscles.</p>
      </Card>
      <Card title="🌅 Morning routine"><ol>{routine.map(x => <li key={x}>{x}</li>)}</ol><p className="hint">Walk in the morning and do strength in the evening, or the other way round.</p></Card>
      <Card title="🧠 Mental activities"><ul>{mental.map(x => <li key={x}>{x}</li>)}</ul></Card>
    </div>
    {workouts.length > 0 && <Card title="💪 Strength workouts" color="tint-lilac">
      {workouts.map(k => <details key={k.name} className="mini"><summary><b>{k.name}</b></summary>
        <ol>{k.exercises.map((e, i) => <li key={i}><b>{e.name}</b>: {e.sets} set(s) × {e.reps}{e.rest && `, rest ${e.rest}`}<br />{e.instructions} {e.care && <span className="hint">⚠️ {e.care}</span>}</li>)}</ol></details>)}
      <p className="hint">Move up only if last week felt comfortable. Stop for sharp pain, chest pain, dizziness or unusual breathlessness, and see a doctor.</p>
      <a className="btn small" href="#/history/log">Log sets and reps</a></Card>}
    <Card title="📊 Week summary" color="mint">
      <dl className="facts">
        <div><dt>Walking</dt><dd>{s.walkingMinutes.done}/{s.walkingMinutes.planned} min</dd></div><div><dt>Workouts</dt><dd>{s.strengthWorkouts.done}/{s.strengthWorkouts.planned}</dd></div>
        <div><dt>Meditation</dt><dd>{s.meditation.done}/{s.meditation.planned}</dd></div><div><dt>Pranayama</dt><dd>{s.pranayama.done}/{s.pranayama.planned}</dd></div>
        <div><dt>Mind tasks</dt><dd>{s.mentalTasks.done}/{s.mentalTasks.total}</dd></div>
        <div><dt>Energy: start → end</dt><dd>{s.energy.firstHalf ?? '–'} → {s.energy.secondHalf ?? '–'}</dd></div><div><dt>Mood: start → end</dt><dd>{s.mood.firstHalf ?? '–'} → {s.mood.secondHalf ?? '–'}</dd></div>
      </dl>
      {s.difficultiesAndNotes.length > 0 && <ul>{s.difficultiesAndNotes.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      <Field label="Weekly reflection and difficulties"><Input area key={w.id} value={w.reflection} onSave={v => save('plan_weeks', { ...w, reflection: v })} /></Field>
    </Card>
    <Export from={w.start_date} to={w.end_date} month={P.nextMonth(plan.month)} />
  </>
}

function Month({ month }) {
  const { data } = useStore()
  const [pick, setPick] = useState(null)
  const first = month + '-01', plan = data.plans.find(p => p.month === first && p.is_current)
  if (!plan) return <Empty>No plan for this month yet. <a href="#/plans/import">Import one</a></Empty>
  const tasks = data.plan_tasks.filter(t => t.plan_id === plan.id), weeks = data.plan_weeks.filter(w => w.plan_id === plan.id).sort((a, b) => a.number - b.number)
  const from = [first, ...weeks.map(w => w.start_date)].sort()[0], to = U.monthEnd(first)
  const all = P.progress(tasks, data), days = U.range(from, to)
  return <>
    <Card color="yellow"><h2>{plan.title}</h2><Bar label={`Month progress: ${all.done} of ${all.total} tasks`} value={all.pct} /></Card>
    <Card title="Calendar">
      <div className="legend"><span><i className="cell planned" />Planned</span><span><i className="cell part" />Partly done</span><span><i className="cell full" />All done</span><span>😌 Recovery</span></div>
      <div className="grid7">{['M','T','W','T','F','S','S'].map((d, k) => <i key={k}>{d}</i>)}
        {Array.from({ length: (U.parse(from).getDay() + 6) % 7 }, (_, k) => <i key={'x' + k} />)}
        {days.map(d => { const day = tasks.filter(t => t.task_date === d), p = P.progress(day, data)
          const cls = !day.length ? 'none' : p.total && p.done === p.total ? 'full' : p.done ? 'part' : 'planned'
          return <button key={d} className={`cell ${cls} ${d === U.today() ? 'now' : ''}`} onClick={() => setPick(d)} aria-label={`${U.fmt(d)}: ${day.length ? `${p.done} of ${p.total} done` : 'nothing planned'}`}>
            {+d.slice(8)}<small>{day.some(t => t.link === 'rest') ? '😌' : day.length ? `${p.done}/${p.total}` : ''}</small></button> })}</div>
      {pick && <div className="mini"><header><b>{U.fmt(pick, { weekday: 'long', day: 'numeric', month: 'long' })}</b><button className="link" onClick={() => setPick(null)}>Close</button></header><TaskList tasks={tasks.filter(t => t.task_date === pick)} data={data} /></div>}
    </Card>
    <div className="cols">
      <Card title="Weeks" color="tint-blue">{weeks.map(w => <a key={w.id} className="weeklink" href={'#/plans/week/' + w.id}><b>{w.name}</b><span>{U.fmt(w.start_date)} – {U.fmt(w.end_date)}</span></a>)}</Card>
      <Card title="Objectives and milestones" color="tint-pink"><ul>{plan.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
        {plan.milestones.map((m, i) => <label key={i} className="ms"><input type="checkbox" checked={!!m.done} onChange={() => save('plans', { ...plan, milestones: plan.milestones.map((x, j) => j === i ? { ...x, done: !x.done } : x) })} /><span>{m.title}</span></label>)}
      </Card>
    </div>
    <Export from={from} to={to} month={P.nextMonth(first)} />
  </>
}

function Import() {
  const { data } = useStore()
  const latest = data.plans.map(p => P.monthKey(p.month)).sort().at(-1)
  const [month, setMonth] = useState(latest ? P.nextMonth(latest) : '2027-01'), [text, setText] = useState(''), [plan, setPlan] = useState(null), [unread, setUnread] = useState([]), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const current = data.plans.find(p => P.monthKey(p.month) === (plan?.month || month) && p.is_current)
  const preview = () => { try { const r = P.readInput(text, month); const n = P.normalise(r.plan, month); setPlan(n); setUnread(r.unread); setMsg(n.month !== month ? `The file says ${P.monthName(n.month + '-01')}, so that month is used.` : '') } catch (e) { setPlan(null); setMsg(e.message) } }
  const file = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { setText(await f.text()); setPlan(null) } }
  const editDay = (wi, di, fn) => setPlan({ ...plan, weeks: plan.weeks.map((w, i) => i !== wi ? w : { ...w, days: w.days.map((d, j) => j === di ? fn(d) : d).filter(Boolean) }) })
  const moveDay = (wi, di, date) => setPlan({ ...plan, weeks: plan.weeks.map((w, i) => i !== wi ? w : { ...w, start: date < w.start ? date : w.start, end: date > w.end ? date : w.end, days: w.days.map((d, j) => j === di ? { ...d, date } : d) }) })
  const check = plan && P.validate(plan)
  const publish = async () => {
    if (current && !confirm(`Replace the ${P.monthName(current.month)} plan? The old version is kept in History.`)) return
    setBusy(true)
    try { await publishPlan(plan); location.hash = '#/plans/month/' + plan.month } catch (e) { setMsg('Not saved: ' + e.message); setBusy(false) }
  }
  return <>
    <Card title="1. Get a plan from your AI" color="tint-blue">
      <Field label="Month"><input type="month" value={month} min="2027-01" onChange={e => { if (e.target.value) { setMonth(e.target.value); setPlan(null) } }} /></Field>
      <Prompt month={month} />
    </Card>
    <Card title="2. Paste or upload it">
      <textarea rows={8} value={text} onChange={e => { setText(e.target.value); setPlan(null) }} aria-label="Plan text or JSON" placeholder={'Paste JSON or plain text, for example:\nWeek 1\nFebruary 1\n- 25-minute walk\n- 5-minute meditation'} />
      <Field label="Or choose a .json or .txt file"><input type="file" accept=".json,.txt,.md" onChange={file} /></Field>
      <button className="btn yellow" disabled={!text.trim()} onClick={preview}>Preview</button>
      {current && <button className="btn" onClick={() => { setText(JSON.stringify(P.toJson(data, current), null, 1)); setPlan(null) }}>Load current plan to revise</button>}
      {msg && <p role="status">{msg}</p>}
    </Card>
    {plan && <Card title={`3. Check: ${P.monthName(plan.month + '-01')}`} color="tint-yellow">
      <Field label="Title"><input value={plan.title} onChange={e => setPlan({ ...plan, title: e.target.value })} /></Field>
      <p>{plan.weeks.length} weeks, {plan.weeks.flatMap(w => w.days).length} days, {plan.weeks.flatMap(w => w.days).flatMap(d => d.tasks).length} tasks, {plan.workouts.length} workouts</p>
      {check.errors.length > 0 && <div className="mini tint-pink" role="alert"><b>Please fix before saving:</b><ul>{check.errors.map((e, i) => <li key={i}>{e}</li>)}</ul></div>}
      {check.warnings.length > 0 && <div className="mini"><b>Please check:</b><ul>{check.warnings.map((e, i) => <li key={i}>{e}</li>)}</ul></div>}
      {unread.length > 0 && <details className="mini"><summary><b>{unread.length} line(s) were not used</b></summary>{unread.map((x, i) => <p key={i}>{x}</p>)}</details>}
      {plan.weeks.map((w, wi) => <details key={wi} className="mini" open={wi === 0}><summary><b>{w.name}</b> ({U.fmt(w.start)} – {U.fmt(w.end)})</summary>
        {w.days.map((d, di) => <div key={di} className="draft-day">
          <div className="row"><input type="date" aria-label="Day date" value={d.date} onChange={e => e.target.value && moveDay(wi, di, e.target.value)} /><b>{/^\d{4}-\d\d-\d\d$/.test(d.date) && U.fmt(d.date, { weekday: 'long' })}</b><button className="link" onClick={() => editDay(wi, di, () => null)}>Remove day</button></div>
          {d.tasks.map((t, ti) => <div className="row" key={ti}><input aria-label="Task" value={t.title} onChange={e => editDay(wi, di, x => ({ ...x, tasks: x.tasks.map((y, k) => k === ti ? { ...y, title: e.target.value } : y) }))} /><button className="link" aria-label="Remove task" onClick={() => editDay(wi, di, x => ({ ...x, tasks: x.tasks.filter((_, k) => k !== ti) }))}>✕</button></div>)}
          <button className="link" onClick={() => editDay(wi, di, x => ({ ...x, tasks: [...x.tasks, { title: 'New task', type: 'mind', link: null, minutes: null }] }))}>+ task</button>
        </div>)}
      </details>)}
      <button className="btn pink" disabled={busy || check.errors.length > 0 || plan.weeks.some(w => w.days.some(d => d.tasks.some(t => !t.title.trim())))} onClick={publish}>{busy ? 'Saving…' : current ? 'Publish new version' : 'Publish plan'}</button>
    </Card>}
  </>
}
function Prompt({ month }) {
  const { data } = useStore()
  const [msg, setMsg] = useState(''), [show, setShow] = useState(false)
  const prev = U.addDays(month + '-01', -1), from = prev.slice(0, 8) + '01'
  const has = data.daily_logs.some(l => l.log_date >= from && l.log_date <= prev)
  const text = P.aiPrompt(month, has ? P.summary(data, from, prev) : null)
  return <>
    <p className="hint">This copies a request for ChatGPT or another AI, with last month’s real progress and notes. Read it before you send it.</p>
    <button className="btn pink" onClick={() => { setShow(true); copy(text, setMsg) }}>Copy request</button> <span role="status">{msg}</span>
    {show && <textarea rows={8} readOnly value={text} aria-label="Request for AI" onFocus={e => e.target.select()} />}
  </>
}

function History() {
  const { data } = useStore()
  const [msg, setMsg] = useState('')
  const restore = async p => {
    if (!confirm('Use this old version again? It becomes a new version. Your ticks and notes stay.')) return
    try { await publishPlan(P.normalise(P.toJson(data, p), P.monthKey(p.month))); setMsg('Restored ✓') } catch (e) { setMsg(e.message) }
  }
  return <Card title="All versions">{msg && <p role="status">{msg}</p>}
    {[...data.plans].sort((a, b) => b.month.localeCompare(a.month) || b.version - a.version).map(p => <div className="mini" key={p.id}>
      <header><b>{P.monthName(p.month)} · version {p.version}</b>{p.is_current && <span className="pill">current</span>}</header>
      <p className="hint">{p.title} · saved {new Date(p.created_at || Date.now()).toLocaleDateString('en-IN')}</p>
      <details><summary>View</summary><pre>{JSON.stringify(P.toJson(data, p), null, 1)}</pre></details>
      {!p.is_current && <button className="link" onClick={() => restore(p)}>Use this version</button>}
    </div>)}
  </Card>
}

export default function Plans({ param, sub }) {
  const { data } = useStore()
  const current = data.plans.filter(p => p.is_current).sort((a, b) => a.month.localeCompare(b.month))
  if (param === 'week') return <Week key={sub} id={sub} />
  const tab = ['weeks','month','import','history'].includes(param) ? param : 'today'
  const thisMonth = U.today().slice(0, 7), fallback = current.find(p => P.monthKey(p.month) >= thisMonth) || current.at(-1)
  const month = sub || (fallback ? P.monthKey(fallback.month) : '2027-01')
  return <>
    <h1>My Plans</h1>
    <Tabs value={tab} onChange={k => { location.hash = k === 'today' ? '#/plans' : '#/plans/' + k }} items={[['today','Today'],['weeks','Weeks'],['month','Month view'],['import','Import'],['history','History']]} />
    {tab === 'month' && current.length > 1 && <select aria-label="Month" value={month} onChange={e => { location.hash = `#/plans/month/${e.target.value}` }}>{current.map(p => <option key={p.id} value={P.monthKey(p.month)}>{P.monthName(p.month)}</option>)}</select>}
    {tab === 'today' && <><TodayView date={param === 'today' ? sub : null} /><CalendarButton /></>}
    {tab === 'month' && <Month key={month} month={month} />}
    {tab === 'import' && <Import />}
    {tab === 'history' && <History />}
    {tab === 'weeks' && [...current].reverse().map(p => <section key={p.id}><h2 className="month-title">{p.title}</h2><div className="cols">
      {data.plan_weeks.filter(w => w.plan_id === p.id).sort((a, b) => a.number - b.number).map(w => {
        const tasks = data.plan_tasks.filter(t => t.plan_id === p.id && t.task_date >= w.start_date && t.task_date <= w.end_date), pr = P.progress(tasks, data)
        const now = U.today() >= w.start_date && U.today() <= w.end_date
        return <a key={w.id} className={`card weekcard ${now ? 'yellow' : ''}`} href={'#/plans/week/' + w.id}>
          <h3>{w.name}</h3><p>{U.fmt(w.start_date)} – {U.fmt(w.end_date)} {now && <span className="pill">this week</span>}</p>
          <Bar label={`${pr.done} of ${pr.total}`} value={pr.pct} /></a> })}
    </div></section>)}
    {tab === 'weeks' && !current.length && <Empty>No plans yet.</Empty>}
  </>
}
