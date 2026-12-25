import { useState } from 'react'
import { useStore } from '../lib/store.js'
import * as U from '../lib/util.js'
import { Tabs } from '../ui/kit.jsx'
import { Chart } from '../ui/charts.jsx'

const CHARTS = [
  ['weight','Weight','avg',' kg','#ff7aa8'], ['waist_cm','Waist','avg',' cm','#ff9f45'], ['energy','Energy','avg','/5','#8f6bff'], ['mood','Mood','avg','/5','#2fbf78'],
  ['sleep_hours','Sleep','avg',' h','#6cc8ff'], ['walk_minutes','Walking time','sum',' min','#6cc8ff'], ['walk_km','Walking distance','sum',' km','#ffd93d'],
  ['strength_done','Strength days','count','','#ff7aa8'], ['meditation_done','Meditation days','count','','#b39bff'], ['habits','Habit completion','habits','%','#5fdb9a'],
]

export default function Analytics() {
  const { data } = useStore()
  const [view, setView] = useState('week')
  const t = U.today()
  let buckets
  if (view === 'year') {
    const year = Math.max(2027, +t.slice(0, 4))
    buckets = Array.from({ length: 12 }, (_, i) => { const a = `${year}-${U.pad(i + 1)}-01`; return { a, b: U.monthEnd(a), label: U.fmt(a, { month: 'short' }) } })
  } else buckets = U.range(U.addDays(t, view === 'week' ? -6 : -29), t).map(d => ({ a: d, b: d, label: U.fmt(d, view === 'week' ? { weekday: 'short' } : undefined) }))
  const logs = U.logMap(data), entries = U.entryMap(data), active = data.habits.filter(h => h.status === 'active')
  const value = (b, k, kind) => {
    if (kind === 'habits') {
      if (b.a === b.b) { const s = active.map(h => U.habitState(h, b.a, logs, entries)); const n = s.filter(x => x !== 'skipped').length
        return b.a >= (data.profiles[0]?.baseline_date || U.YEAR_START) && n ? Math.round(U.count(s, x => x === 'done') / n * 100) : null }
      return U.periodStats(data, b.a, b.b).habits
    }
    const rows = U.between(data.daily_logs, b.a, b.b)
    if (kind === 'count') return rows.length ? U.count(rows, r => r[k]) : null
    return U[kind](rows, k)
  }
  return <>
    <h1>Analytics</h1>
    <Tabs value={view} onChange={setView} items={[['week','Week'],['month','Month'],['year','Year']]} />
    <p className="hint">{view === 'year' ? 'One point for each month.' : view === 'week' ? 'The last 7 days.' : 'The last 30 days.'}</p>
    <div className="cols">{CHARTS.map(([k, title, kind, unit, color]) => <Chart key={k + view} title={title} unit={unit} color={color} type={kind === 'avg' ? 'line' : 'bar'} points={buckets.map(b => ({ label: b.label, v: value(b, k, kind) }))} />)}</div>
  </>
}
