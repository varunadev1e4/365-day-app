import { useState } from 'react'
import { useStore, save, remove, saveLog } from '../lib/store.js'
import * as U from '../lib/util.js'
import { Card, Field, Input, Empty } from '../ui/kit.jsx'

export default function Habits() {
  const { data } = useStore()
  const t = U.today(), logs = U.logMap(data), entries = U.entryMap(data)
  const [month, setMonth] = useState(U.monthStart(U.notBefore(t))), [open, setOpen] = useState(null), [name, setName] = useState('')
  const list = [...data.habits].sort((a, b) => a.position - b.position)

  const mark = (h, date, next) => {
    const entry = s => save('habit_entries', { habit_id: h.id, log_date: date, status: s })
    if (!h.source) return entry(next || 'none')
    entry(next === 'skipped' ? 'skipped' : 'none')
    const minutes = h.source.endsWith('_minutes')
    if (next === 'done') saveLog(date, { [h.source]: minutes ? logs[date]?.[h.source] || (h.source === 'walk_minutes' ? data.profiles[0]?.walk_minutes || 20 : 15) : true })
    else if (logs[date]?.[h.source]) saveLog(date, { [h.source]: minutes ? null : false })
  }
  const cycle = (h, date) => { const s = U.habitState(h, date, logs, entries); mark(h, date, s === 'done' ? 'skipped' : s === 'skipped' ? null : 'done') }
  const add = e => { e.preventDefault(); if (!name.trim()) return; save('habits', { name: name.trim(), icon: '⭐', source: null, per_week: 7, status: 'active', position: list.length, start_date: t }); setName('') }
  const days = U.range(month, U.monthEnd(month))

  return <>
    <h1>Habits</h1>
    <p className="hint">Tap a button: done → skipped → empty. Skipped days never count against you.</p>
    {list.filter(h => h.status === 'active').map(h => {
      const s = U.streak(h, logs, entries), state = U.habitState(h, t, logs, entries)
      return <Card key={h.id} className="habit">
        <div className="habit-top">
          <button className={`tick ${state || ''}`} disabled={t < U.YEAR_START} onClick={() => cycle(h, t)} aria-label={`${h.name} today: ${state || 'not marked'}`}>{state === 'done' ? '✓' : state === 'skipped' ? '↷' : h.icon}</button>
          <div><h3>{h.name}</h3><p>{s.n} {s.unit} streak · {h.per_week === 7 ? 'daily' : `${h.per_week}× a week`}</p>
            <p>Week {U.show(U.habitPct(h, U.weekStart(t), t, logs, entries), '%')} · Month {U.show(U.habitPct(h, U.monthStart(t), t, logs, entries), '%')}</p></div>
          <button className="btn small" onClick={() => setOpen(open === h.id ? null : h.id)} aria-expanded={open === h.id}>{open === h.id ? 'Close' : 'History'}</button>
        </div>
        {open === h.id && <>
          <div className="monthnav"><button className="btn small" disabled={month <= U.YEAR_START} onClick={() => setMonth(U.monthStart(U.addDays(month, -1)))}>←</button><b>{U.fmt(month, { month: 'long', year: 'numeric' })}</b><button className="btn small" onClick={() => setMonth(U.addDays(U.monthEnd(month), 1))}>→</button></div>
          <div className="grid7">{['M','T','W','T','F','S','S'].map((d, i) => <i key={i}>{d}</i>)}
            {Array.from({ length: (U.parse(month).getDay() + 6) % 7 }, (_, i) => <i key={'x' + i} />)}
            {days.map(d => <button key={d} disabled={d > t || d < U.YEAR_START} className={'cell ' + (U.habitState(h, d, logs, entries) || '')} onClick={() => cycle(h, d)}>{+d.slice(8)}</button>)}</div>
          <div className="row">
            <Field label="Name"><Input value={h.name} onSave={v => v && save('habits', { ...h, name: v })} /></Field>
            <Field label="Icon"><Input value={h.icon} maxLength={4} onSave={v => save('habits', { ...h, icon: v })} /></Field>
            <Field label="How often"><select value={h.per_week} onChange={e => save('habits', { ...h, per_week: +e.target.value })}>{[7,6,5,4,3,2,1].map(n => <option key={n} value={n}>{n === 7 ? 'Every day' : `${n} times a week`}</option>)}</select></Field>
          </div>
          <button className="link" onClick={() => save('habits', { ...h, status: 'paused' })}>Pause</button>
          <button className="link" onClick={() => save('habits', { ...h, status: 'archived' })}>Archive</button>
        </>}
      </Card>
    })}
    <Card title="Add your own habit"><form className="row" onSubmit={add}><Field label="Habit name"><input value={name} onChange={e => setName(e.target.value)} /></Field><button className="btn pink">Add</button></form></Card>
    <Card title="Paused and archived">
      {list.filter(h => h.status !== 'active').map(h => <p key={h.id}>{h.icon} {h.name} <span className="pill">{h.status}</span>
        <button className="link" onClick={() => save('habits', { ...h, status: 'active' })}>Resume</button>
        <button className="link" onClick={() => confirm('Delete this habit and its history?') && remove('habits', h)}>Delete</button></p>)}
      {list.every(h => h.status === 'active') && <Empty>Nothing here.</Empty>}
    </Card>
  </>
}
