import { useState } from 'react'
import { useStore, save } from '../lib/store.js'
import * as U from '../lib/util.js'
import { Card, Field, Input, Tabs } from '../ui/kit.jsx'
import { Chart } from '../ui/charts.jsx'

const Q = { week: [['well','What went well?'],['hard','What was difficult?'],['learn','What did I learn?'],['next','What should I improve next week?']],
  month: [['reflect','Monthly reflection'],['notes','Notes']] }

export default function Reviews() {
  const { data } = useStore()
  const [kind, setKind] = useState('week'), [anchor, setAnchor] = useState(U.today())
  const a = kind === 'week' ? U.weekStart(anchor) : U.monthStart(anchor), b = kind === 'week' ? U.addDays(a, 6) : U.monthEnd(a)
  const s = U.periodStats(data, a, b), logs = U.logMap(data)
  const review = data.reviews.find(r => r.kind === kind && r.period_start === a)
  const days = U.range(a, b)
  const series = k => days.map(d => ({ label: String(+d.slice(8)), v: logs[d]?.[k] ?? null }))
  const facts = [['Days recorded', s.logged], ['Weight (avg)', U.show(s.weight, ' kg')], ['Waist (avg)', U.show(s.waist, ' cm')], ['Energy', U.show(s.energy, '/5')], ['Mood', U.show(s.mood, '/5')], ['Sleep', U.show(s.sleep, ' h')],
    ['Walking', U.show(s.walkMin, ' min')], ['Distance', U.show(s.walkKm, ' km')], ['Strength', s.strength], ['Meditation', U.show(s.meditation, '%')], ['Habits', U.show(s.habits, '%')]]
  return <>
    <h1>Reviews</h1>
    <Tabs value={kind} onChange={setKind} items={[['week','Weekly'],['month','Monthly']]} />
    <div className="monthnav"><button className="btn" onClick={() => setAnchor(U.addDays(a, -1))}>←</button><b>{U.fmt(a)} – {U.fmt(b, { day: 'numeric', month: 'short', year: 'numeric' })}</b><button className="btn" disabled={b >= U.today()} onClick={() => setAnchor(U.addDays(b, 1))}>→</button></div>
    <Card color="mint"><dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></Card>
    {kind === 'month' && <div className="cols">
      <Chart title="Weight" unit=" kg" points={series('weight')} /><Chart title="Waist" unit=" cm" color="#ff9f45" points={series('waist_cm')} />
      <Chart title="Energy" color="#8f6bff" points={series('energy')} /><Chart title="Mood" color="#2fbf78" points={series('mood')} />
      <Chart title="Sleep" unit=" h" color="#6cc8ff" points={series('sleep_hours')} /><Chart title="Walking" type="bar" unit=" min" color="#ffd93d" points={series('walk_minutes')} />
    </div>}
    <Card title="Your words" color="tint-yellow">
      {Q[kind].map(([k, label]) => <Field key={a + kind + k} label={label}><Input area value={review?.answers?.[k]} onSave={v => save('reviews', { kind, period_start: a, answers: { ...review?.answers, [k]: v } })} /></Field>)}
    </Card>
  </>
}
