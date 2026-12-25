import { useStore } from '../lib/store.js'
import * as U from '../lib/util.js'
import { Card, Stat, Bar, Sprout } from '../ui/kit.jsx'
import { Chart } from '../ui/charts.jsx'
import { DayPlan } from './Plans.jsx'

export default function Dashboard() {
  const { data } = useStore()
  const t = U.today(), base = data.profiles[0] || {}, logs = U.logMap(data), entries = U.entryMap(data)
  const inYear = t >= U.YEAR_START && t <= U.YEAR_END
  const dayNo = U.diffDays(U.YEAR_START, t) + 1
  const weight = U.latest(data.daily_logs, 'weight') ?? base.weight
  const change = weight != null && base.weight != null ? U.round(weight - base.weight) : null
  const last7 = U.periodStats(data, U.addDays(t, -6), t), week = U.periodStats(data, U.weekStart(t), t), month = U.periodStats(data, U.monthStart(t), t)
  const active = data.habits.filter(h => h.status === 'active').sort((a, b) => a.position - b.position)
  const doneToday = U.count(active, h => U.habitState(h, t, logs, entries) === 'done')
  const logged = U.count(data.daily_logs, l => l.log_date >= U.YEAR_START && l.log_date <= U.YEAR_END && !['empty','today','future'].includes(U.dayStatus(l, l.log_date)))
  const recent = U.range(U.addDays(t, -29), t)
  const series = k => recent.map(d => ({ label: U.fmt(d), v: logs[d]?.[k] ?? null }))
  const walkBest = Math.max(0, ...data.daily_logs.map(l => l.walk_minutes || 0))

  return <>
    <Card color="yellow hero">
      <div>
        <p className="eyebrow">{U.fmt(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <h1>{inYear ? `Day ${dayNo} of 365` : t < U.YEAR_START ? `${U.diffDays(t, U.YEAR_START)} days to Day 1` : 'Your year is complete'}</h1>
        <p>{logged} of 365 days recorded. Every entry counts.</p>
        <a className="btn dark" href="#/daily">Log today →</a>
      </div>
      <Sprout size={120} wink={doneToday > 0} />
    </Card>
    <DayPlan date={t} />
    <div className="stats">
      <Stat color="pink" label="Weight" value={U.show(weight, ' kg')} sub={change == null ? '' : `${change > 0 ? '+' : ''}${change} kg from start`} />
      <Stat color="blue" label="Energy" value={U.show(U.latest(data.daily_logs, 'energy') ?? base.energy, '/5')} sub="latest" />
      <Stat color="mint" label="Mood" value={U.show(U.latest(data.daily_logs, 'mood') ?? base.mood, '/5')} sub="latest" />
      <Stat color="lilac" label="Sleep" value={U.show(last7.sleep ?? base.sleep_hours, ' h')} sub={last7.sleep == null ? 'baseline' : '7-day average'} />
    </div>
    <div className="cols">
      <Card title="Last 7 days">
        <Bar label={`Walking: ${last7.walkMin ?? 0} min`} value={base.walk_minutes ? Math.round((last7.walkMin || 0) / (base.walk_minutes * 7) * 100) : null} color="blue" />
        <p className="hint">Compared with your starting {base.walk_minutes} min a day. Best single day: {walkBest} min.</p>
        <Bar label={`Strength: ${last7.strength} workout(s)`} value={Math.round(last7.strength / (data.habits.find(h => h.source === 'strength_done')?.per_week || 3) * 100)} color="pink" />
        <Bar label="Meditation" value={last7.meditation} color="lilac" />
        <Bar label="Pranayama" value={last7.pranayama} color="yellow" />
      </Card>
      <Card title="Today's habits" right={<span className="pill">{doneToday}/{active.length}</span>}>
        <ul className="streaks">{active.map(h => { const s = U.streak(h, logs, entries), done = U.habitState(h, t, logs, entries) === 'done'
          return <li key={h.id} className={done ? 'done' : ''}><span>{h.icon} {h.name}</span><em>{s.n ? `🔥 ${s.n} ${s.unit}${s.n > 1 ? 's' : ''}` : 'ready'}</em></li> })}</ul>
      </Card>
    </div>
    <div className="cols">
      {[['This week', week], ['This month', month]].map(([name, s]) => <Card key={name} title={name} color={name === 'This week' ? 'mint' : 'blue'}>
        <dl className="facts">
          <div><dt>Days recorded</dt><dd>{s.logged}</dd></div><div><dt>Habits</dt><dd>{U.show(s.habits, '%')}</dd></div>
          <div><dt>Walking</dt><dd>{U.show(s.walkMin, ' min')}</dd></div><div><dt>Workouts</dt><dd>{s.strength}</dd></div>
          <div><dt>Mood</dt><dd>{U.show(s.mood)}</dd></div><div><dt>Energy</dt><dd>{U.show(s.energy)}</dd></div>
        </dl>
      </Card>)}
    </div>
    <div className="cols">
      <Chart title="Weight, 30 days" points={series('weight')} unit=" kg" />
      <Chart title="Walking, 30 days" points={series('walk_minutes')} type="bar" unit=" min" color="#6cc8ff" />
      <Chart title="Mood, 30 days" points={series('mood')} color="#2fbf78" />
      <Chart title="Energy, 30 days" points={series('energy')} color="#8f6bff" />
    </div>
  </>
}
