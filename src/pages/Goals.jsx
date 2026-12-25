import { useState } from 'react'
import { useStore, save, remove } from '../lib/store.js'
import * as U from '../lib/util.js'
import { Card, Field, Num, Bar, Tabs, Empty } from '../ui/kit.jsx'

const CATS = { physical: ['💪 Physical', 'tint-blue'], mental: ['🧠 Mental', 'tint-lilac'], emotional: ['💗 Emotional', 'tint-pink'] }
const METRICS = { manual: 'I will update it myself', weight: 'Latest weight', walk_minutes: 'Longest walk (min)', meditation_days: 'Meditation days', journal_days: 'Journaling days', social_days: 'Social days', strength_days: 'Strength days', outdoor_days: 'Outdoor days' }
const DAYS = { meditation_days: 'meditation_done', journal_days: 'journal_done', social_days: 'social_done', strength_days: 'strength_done', outdoor_days: 'outdoor_minutes' }

function current(g, data) {
  if (g.metric === 'manual') return g.current_value ?? g.start_value
  const logs = data.daily_logs.filter(l => !g.start_date || l.log_date >= g.start_date)
  if (g.metric === 'weight') return U.latest(logs, 'weight') ?? g.start_value
  if (g.metric === 'walk_minutes') return Math.max(g.start_value || 0, ...logs.map(l => l.walk_minutes || 0))
  return U.count(logs, l => l[DAYS[g.metric]])
}
const progress = (g, c) => g.target_value == null || c == null || g.target_value === g.start_value ? null
  : Math.max(0, Math.min(100, Math.round((c - (g.start_value || 0)) / (g.target_value - (g.start_value || 0)) * 100)))

function GoalForm({ goal, onDone }) {
  const [f, setF] = useState(goal)
  const up = k => e => setF({ ...f, [k]: e.target.value })
  const num = v => v === '' || v == null ? null : Number(v)
  const submit = e => { e.preventDefault(); save('goals', { ...f, start_value: num(f.start_value), target_value: num(f.target_value), start_date: f.start_date || null, target_date: f.target_date || null }); onDone() }
  return <form className="stack" onSubmit={submit}>
    <Field label="Goal"><input required value={f.title || ''} onChange={up('title')} /></Field>
    <Field label="Description"><textarea rows={2} value={f.description || ''} onChange={up('description')} /></Field>
    <div className="row">
      <Field label="Category"><select value={f.category} onChange={up('category')}>{Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Field>
      <Field label="Measure by"><select value={f.metric} onChange={up('metric')}>{Object.entries(METRICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <Field label="Unit"><input value={f.unit || ''} onChange={up('unit')} /></Field>
    </div>
    <div className="row">
      <Field label="Start value"><input type="number" step="any" value={f.start_value ?? ''} onChange={up('start_value')} /></Field>
      <Field label="Target value"><input type="number" step="any" value={f.target_value ?? ''} onChange={up('target_value')} /></Field>
      <Field label="Start date"><input type="date" value={f.start_date || ''} onChange={up('start_date')} /></Field>
      <Field label="Target date"><input type="date" value={f.target_date || ''} onChange={up('target_date')} /></Field>
    </div>
    <div><button className="btn pink">Save goal</button> <button type="button" className="btn" onClick={onDone}>Cancel</button></div>
  </form>
}

export default function Goals() {
  const { data } = useStore()
  const [tab, setTab] = useState('open'), [edit, setEdit] = useState(null)
  const list = data.goals.filter(g => tab === 'done' ? g.completed_on : !g.completed_on)
  return <>
    <h1>Goals</h1>
    <Tabs value={tab} onChange={setTab} items={[['open','Active'],['done','Completed 🏆']]} />
    {!edit && <button className="btn yellow" onClick={() => setEdit({ category: 'physical', metric: 'manual', milestones: [], start_date: U.today() })}>+ New goal</button>}
    {edit && <Card title={edit.id ? 'Edit goal' : 'New goal'}><GoalForm key={edit.id || 'new'} goal={edit} onDone={() => setEdit(null)} /></Card>}
    {!list.length && <Empty>{tab === 'done' ? 'Finished goals will rest here.' : 'No goals yet. Add one when you feel ready.'}</Empty>}
    <div className="cols">{list.map(g => { const c = current(g, data), ms = g.milestones || []
      const setMs = m => save('goals', { ...g, milestones: m })
      return <Card key={g.id} title={g.title} color={CATS[g.category][1]} right={<span className="pill">{CATS[g.category][0]}</span>}>
        {g.description && <p>{g.description}</p>}
        <Bar label={`${c ?? '–'} → ${g.target_value ?? '–'} ${g.unit || ''}`} value={progress(g, c)} />
        <p className="hint">{g.start_date && `From ${U.fmt(g.start_date)}`} {g.target_date && `to ${U.fmt(g.target_date, { day: 'numeric', month: 'short', year: 'numeric' })}`}</p>
        {g.metric === 'manual' && <Field label="Current value"><Num min={undefined} step="any" value={g.current_value} onSave={v => save('goals', { ...g, current_value: v })} /></Field>}
        <p className="label">Milestones</p>
        {ms.map((m, i) => <label key={i} className="ms"><input type="checkbox" checked={m.done} onChange={() => setMs(ms.map((x, j) => j === i ? { ...x, done: !x.done } : x))} /><span>{m.title}</span><button className="link" onClick={() => setMs(ms.filter((_, j) => j !== i))} aria-label="Remove milestone">✕</button></label>)}
        <form className="row" onSubmit={e => { e.preventDefault(); const v = e.target.m.value.trim(); if (v) { setMs([...ms, { title: v, done: false }]); e.target.reset() } }}><input name="m" placeholder="New milestone" aria-label="New milestone" /><button className="btn small">Add</button></form>
        <button className="link" onClick={() => save('goals', { ...g, completed_on: g.completed_on ? null : U.today() })}>{g.completed_on ? 'Reopen' : 'Mark complete'}</button>
        <button className="link" onClick={() => { setEdit(g); scrollTo(0, 0) }}>Edit</button>
        <button className="link" onClick={() => confirm('Delete this goal?') && remove('goals', g)}>Delete</button>
      </Card> })}</div>
  </>
}
