import { useState } from 'react'
import { useStore, save, remove, saveLog } from '../lib/store.js'
import * as U from '../lib/util.js'
import * as P from '../lib/plan.js'
import { Card, Field, Empty } from '../ui/kit.jsx'
import { Chart } from '../ui/charts.jsx'

const n = v => v === '' || v == null ? null : Math.max(0, Number(v))
const int = v => v === '' || v == null ? null : Math.round(n(v))

function LogWorkout({ date: initial, data }) {
  const [date, setDate] = useState(initial), [name, setName] = useState(''), [minutes, setMin] = useState(''), [rows, setRows] = useState([]), [msg, setMsg] = useState('')
  const ex = data.exercises.filter(e => !e.archived)
  const row = id => { const e = data.exercises.find(x => x.id === id); return { key: crypto.randomUUID(), id, sets: Array.from({ length: e?.sets || 1 }, () => ({ reps: '', weight: '', seconds: '' })) } }
  const edit = (i, sets) => setRows(rows.map((r, j) => j === i ? { ...r, sets } : r))
  const load = id => { const r = data.routines.find(x => x.id === id); if (!r) return; setName(r.name); setRows(r.exercise_ids.filter(x => ex.some(e => e.id === x)).map(row)) }
  const submit = () => {
    const filled = rows.flatMap(r => r.sets.filter(s => s.reps !== '' || s.weight !== '' || s.seconds !== '').map((s, i) => ({ exercise_id: r.id, set_no: i + 1, reps: int(s.reps), weight: n(s.weight), seconds: int(s.seconds) })))
    if (!filled.length) return setMsg('Fill at least one set first.')
    const s = save('workout_sessions', { log_date: date, name: name.trim() || 'Workout', minutes: minutes === '' ? null : Math.min(1440, int(minutes)) })
    filled.forEach(x => save('session_sets', { ...x, session_id: s.id }))
    saveLog(date, { strength_done: true, workout_name: s.name, ...(s.minutes != null && { exercise_minutes: s.minutes }) })
    setRows([]); setName(''); setMin(''); setMsg('Workout saved. Well done! 💪')
  }
  return <Card title="Log a workout" color="tint-blue">
    <div className="row">
      <Field label="Date"><input type="date" value={date} max={U.today()} onChange={e => e.target.value && setDate(e.target.value)} /></Field>
      <Field label="Start from a routine"><select value="" onChange={e => load(e.target.value)}><option value="">Choose…</option>{data.routines.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
      <Field label="Name"><input value={name} onChange={e => setName(e.target.value)} /></Field>
      <Field label="Minutes"><input type="number" min="0" value={minutes} onChange={e => setMin(e.target.value)} /></Field>
    </div>
    {rows.map((r, i) => <div className="mini" key={r.key}>
      <header><b>{data.exercises.find(e => e.id === r.id)?.name}</b><button className="link" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button></header>
      {r.sets.map((s, k) => <div className="setrow" key={k}><span>Set {k + 1}</span>
        {['reps','weight','seconds'].map(f => <input key={f} type="number" min="0" placeholder={f === 'weight' ? 'kg' : f} aria-label={`Set ${k + 1} ${f}`} value={s[f]} onChange={e => edit(i, r.sets.map((x, m) => m === k ? { ...x, [f]: e.target.value } : x))} />)}</div>)}
      <button className="link" onClick={() => edit(i, [...r.sets, { ...r.sets.at(-1) || { reps: '', weight: '', seconds: '' } }])}>+ set</button>
    </div>)}
    <Field label="Add an exercise"><select value="" onChange={e => e.target.value && setRows([...rows, row(e.target.value)])}><option value="">Choose…</option>{ex.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
    <button className="btn pink" onClick={submit}>Save workout</button> <span role="status">{msg}</span>
  </Card>
}

// Every day with strength work: ticked in a plan or daily tracker, or logged with sets
function Days({ data }) {
  const [n, setN] = useState(20)
  const logs = U.logMap(data), planned = P.currentTasks(data).filter(t => t.area === 'strength')
  const dates = [...new Set([...data.daily_logs.filter(l => l.strength_done).map(l => l.log_date), ...data.workout_sessions.map(s => s.log_date)])].sort().reverse()
  const nameOf = id => data.exercises.find(e => e.id === id)?.name
  return <Card title="Strength days" right={<span className="pill">{dates.length}</span>}>
    {!dates.length && <Empty>Tick a strength task in My Plans and it appears here.</Empty>}
    {dates.slice(0, n).map(date => {
      const sessions = data.workout_sessions.filter(s => s.log_date === date), task = planned.find(t => t.task_date === date)
      const name = sessions[0]?.name || logs[date]?.workout_name || task?.title.replace(/^Strength:\s*/i, '') || 'Strength training'
      const plan = task && data.plans.find(p => p.id === task.plan_id)?.workouts.find(w => (task.title + ' ' + (task.details || '')).toLowerCase().includes(w.name.toLowerCase()))
      return <div className="mini" key={date}>
        <header><b>{name}</b><time>{U.fmt(date, { weekday: 'short', day: 'numeric', month: 'short' })}</time></header>
        {sessions.map(s => <div key={s.id}>
          <ul>{data.session_sets.filter(x => x.session_id === s.id).sort((a, b) => a.set_no - b.set_no).map(x => <li key={x.id}>{nameOf(x.exercise_id)}, set {x.set_no}: {[x.reps != null && `${x.reps} reps`, x.weight != null && `${x.weight} kg`, x.seconds != null && `${x.seconds} s`].filter(Boolean).join(', ')}</li>)}</ul>
          <button className="link" onClick={() => confirm('Delete these logged sets?') && remove('workout_sessions', s)}>Delete sets{s.minutes != null && ` (${s.minutes} min)`}</button>
        </div>)}
        {!sessions.length && plan && <p className="hint">Planned: {plan.exercises.map(e => e.name).join(', ')}</p>}
      </div>
    })}
    {dates.length > n && <button className="btn" onClick={() => setN(n + 20)}>Show more</button>}
  </Card>
}

function Records({ data }) {
  const [sel, setSel] = useState('')
  const dates = Object.fromEntries(data.workout_sessions.map(s => [s.id, s.log_date]))
  const used = data.exercises.filter(e => data.session_sets.some(s => s.exercise_id === e.id))
  const id = sel || used[0]?.id
  const sets = data.session_sets.filter(s => s.exercise_id === id)
  const best = k => { const a = sets.map(s => s[k]).filter(v => v != null).map(Number); return a.length ? Math.max(...a) : null }
  const metric = best('weight') != null ? 'weight' : best('reps') != null ? 'reps' : 'seconds'
  const byDate = {}
  sets.forEach(s => { const d = dates[s.session_id]; if (s[metric] != null) byDate[d] = Math.max(byDate[d] || 0, Number(s[metric])) })
  const walks = U.range(U.addDays(U.today(), -29), U.today()), logs = U.logMap(data)
  return <>
    <Card title="Personal records" color="tint-pink">
      {!used.length ? <Empty>Save a workout and your records appear here.</Empty> : <>
        <select value={id} onChange={e => setSel(e.target.value)} aria-label="Exercise">{used.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
        <dl className="facts"><div><dt>Most reps</dt><dd>{U.show(best('reps'))}</dd></div><div><dt>Heaviest</dt><dd>{U.show(best('weight'), ' kg')}</dd></div><div><dt>Longest hold</dt><dd>{U.show(best('seconds'), ' s')}</dd></div></dl>
        <Chart title={`Best ${metric} per day`} points={Object.keys(byDate).sort().map(d => ({ label: U.fmt(d), v: byDate[d] }))} />
      </>}
    </Card>
    <Chart title="Walking (separate from strength)" type="bar" unit=" min" color="#6cc8ff" points={walks.map(d => ({ label: U.fmt(d), v: logs[d]?.walk_minutes ?? null }))} />
  </>
}

export default function History({ param, sub }) {
  const { data } = useStore()
  // the optional sets-and-reps form, opened from a plan day or the daily tracker
  if (param === 'log') return <><a className="btn small" href="#/history">← Workout history</a><LogWorkout date={/^\d{4}-\d\d-\d\d$/.test(sub || '') ? sub : U.today()} data={data} /></>
  return <>
    <h1>Workout history</h1>
    <Days data={data} />
    <Records data={data} />
  </>
}
