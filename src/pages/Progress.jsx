import { useState } from 'react'
import { useStore, save } from '../lib/store.js'
import * as U from '../lib/util.js'
import { Card, Stat, Bar, Tabs, Field, Input } from '../ui/kit.jsx'
import { Chart } from '../ui/charts.jsx'
import { Export } from './Plans.jsx'
import * as P from '../lib/plan.js'

const Q = { week: [['well','What went well?'],['hard','What was difficult?'],['learn','What did I learn?'],['next','What should I improve next week?']],
  month: [['reflect','How was this month?'],['notes','Notes']] }
const CHARTS = [['weight','Weight','avg',' kg'],['walk_minutes','Walking','sum',' min'],['mood','Mood','avg','/5'],['energy','Energy','avg','/5'],
  ['sleep_hours','Sleep','avg',' h'],['waist_cm','Waist','avg',' cm'],['walk_km','Distance','sum',' km']]

function Year({ logs }) {
  return <Card title="2027 at a glance"><div className="year">{Array.from({ length: 12 }, (_, i) => { const first = `2027-${U.pad(i + 1)}-01`
    return <div key={i}><b>{U.fmt(first, { month: 'short' })}</b><div className="grid7">
      {Array.from({ length: (U.parse(first).getDay() + 6) % 7 }, (_, k) => <i key={'x' + k} />)}
      {U.range(first, U.monthEnd(first)).map(d => { const s = U.dayStatus(logs[d], d)
        return <a key={d} href={'#/daily/' + d} className={`dot ${s}`} aria-label={U.fmt(d)} />})}</div></div> })}</div>
    <p className="hint">Green: full day. Yellow: partly filled.</p></Card>
}

export default function Progress() {
  const { data } = useStore()
  const [view, setView] = useState('week'), [anchor, setAnchor] = useState(U.notBefore(U.today()))
  const t = U.today(), logs = U.logMap(data), base = data.profiles[0] || {}
  const year = Math.max(2027, +anchor.slice(0, 4))
  const a = view === 'week' ? U.weekStart(anchor) : view === 'month' ? U.monthStart(anchor) : `${year}-01-01`
  const b = view === 'week' ? U.addDays(a, 6) : view === 'month' ? U.monthEnd(a) : `${year}-12-31`
  const s = U.periodStats(data, a, b)
  const buckets = view === 'year' ? Array.from({ length: 12 }, (_, i) => { const x = `${year}-${U.pad(i + 1)}-01`; return { a: x, b: U.monthEnd(x), label: U.fmt(x, { month: 'short' }) } })
    : U.range(U.notBefore(a), b).map(d => ({ a: d, b: d, label: view === 'week' ? U.fmt(d, { weekday: 'short' }) : String(+d.slice(8)) }))
  const review = data.reviews.find(r => r.kind === view && r.period_start === a)
  const weight = U.latest(data.daily_logs, 'weight') ?? base.weight
  const change = weight != null && base.weight != null ? U.round(weight - base.weight) : null
  const charts = CHARTS.map(([k, title, kind, unit]) => ({ k, title, unit, kind, points: buckets.map(x => ({ label: x.label, v: U[kind](U.between(data.daily_logs, x.a, x.b), k) })) }))
    .filter(c => c.points.some(p => p.v != null))
  const plan = P.progress(P.currentTasks(data).filter(x => x.task_date >= a && x.task_date <= (b < t ? b : t)), data)

  return <>
    <h1>Progress</h1>
    <nav className="subnav"><a href="#/habits">Habits</a><a href="#/goals">Goals</a><a href="#/history">Workouts</a></nav>
    <Tabs value={view} onChange={v => { setView(v); setAnchor(U.notBefore(t)) }} items={[['week','Week'],['month','Month'],['year','Year']]} />
    {view !== 'year' && <div className="monthnav"><button className="btn small" disabled={a <= U.YEAR_START} onClick={() => setAnchor(U.addDays(a, -1))} aria-label="Earlier">←</button><b>{U.fmt(U.notBefore(a))} – {U.fmt(b)}</b><button className="btn small" disabled={b >= t} onClick={() => setAnchor(U.addDays(b, 1))} aria-label="Later">→</button></div>}
    <div className="stats">
      <Stat label="Weight now" value={U.show(weight, ' kg')} sub={change ? `${change > 0 ? '+' : ''}${change} kg from start` : ''} />
      <Stat label="Mood" value={U.show(s.mood, '/5')} sub="average" />
      <Stat label="Energy" value={U.show(s.energy, '/5')} sub="average" />
      <Stat label="Sleep" value={U.show(s.sleep, ' h')} sub="average" />
    </div>
    <Card title="Consistency">
      <Bar label="Plan tasks" value={plan.pct} />
      <Bar label="Meditation" value={s.meditation} />
      <Bar label="Pranayama" value={s.pranayama} />
      <Bar label="Habits" value={s.habits} />
      <p><b>{s.walkMin ?? 0}</b> walking minutes · <b>{s.strength}</b> strength workouts · <b>{s.logged}</b> days recorded</p>
    </Card>
    {charts.length > 0 && <div className="cols">{charts.map(c => <Chart key={c.k + view + a} title={c.title} unit={c.unit} type={c.kind === 'sum' ? 'bar' : 'line'} color={c.kind === 'sum' ? '#ffd93d' : '#ff5c93'} points={c.points} />)}</div>}
    {view === 'year' && <Year logs={logs} />}
    {view !== 'year' && <>
      <Card title={view === 'week' ? 'Weekly review' : 'Monthly review'}>
        {Q[view].map(([k, label]) => <Field key={a + view + k} label={label}><Input area value={review?.answers?.[k]} onSave={v => save('reviews', { kind: view, period_start: a, answers: { ...review?.answers, [k]: v } })} /></Field>)}
      </Card>
      <details className="more"><summary>Share progress with your AI</summary><Export key={a} from={U.notBefore(a)} to={b} month={P.nextMonth(a)} /></details>
    </>}
  </>
}
