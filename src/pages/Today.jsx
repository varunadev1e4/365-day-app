import { useStore, saveLog, remove } from '../lib/store.js'
import * as U from '../lib/util.js'
import * as P from '../lib/plan.js'
import { Card, Field, Input, Num, Check, Scale } from '../ui/kit.jsx'
import { Day } from './Plans.jsx'

const EMOTIONS = ['Calm','Happy','Hopeful','Grateful','Excited','Tired','Anxious','Sad','Angry','Lonely','Mixed']
const ACTIVITIES = [['walk','strength_done','Strength training','strength'],['meditation_done','Meditation','meditation'],['pranayama_done','Pranayama','pranayama'],
  ['journal_done','Journaling','journal'],['social_done','Talked with someone','social'],['enjoyed_done','Did something I enjoy',null],['rest_day','Rest day','rest']]
  .map(a => a.length === 4 ? a.slice(1) : a)

export default function Today({ param }) {
  const { data } = useStore()
  const t = U.today()
  const date = /^\d{4}-\d\d-\d\d$/.test(param || '') ? param : t
  const future = date > t
  const log = data.daily_logs.find(l => l.log_date === date) || {}
  const unit = data.profiles[0]?.waist_unit || 'cm'
  const set = k => v => saveLog(date, { [k]: v })
  const go = d => { location.hash = d === t ? '#/' : '#/daily/' + d }
  const num = (k, label, extra) => <Field label={label}><Num key={date + k} value={log[k]} onSave={set(k)} {...extra} /></Field>
  const text = (k, label) => <Field label={label}><Input area key={date + k} value={log[k]} onSave={set(k)} /></Field>
  // what today's plan already ticks is not asked again
  const planned = new Set(P.currentTasks(data).filter(x => x.task_date === date).map(x => x.link))
  const dayNo = U.diffDays(U.YEAR_START, date) + 1
  const sub = date < U.YEAR_START ? `${U.diffDays(date, U.YEAR_START)} days to Day 1` : date <= U.YEAR_END ? `Day ${dayNo} of 365` : ''

  return <>
    <header className="datebar card yellow">
      <button className="btn" onClick={() => go(U.addDays(date, -1))} aria-label="Previous day">←</button>
      <label><h1>{date === t ? 'Today' : U.fmt(date, { weekday: 'long' })}</h1>
        <span>{U.fmt(date, { day: 'numeric', month: 'long' })}{sub && ` · ${sub}`}</span>
        <input type="date" value={date} onChange={e => e.target.value && go(e.target.value)} aria-label="Pick a date" /></label>
      <button className="btn" onClick={() => go(U.addDays(date, 1))} aria-label="Next day">→</button>
    </header>
    {date < U.YEAR_START && date === t && <a className="btn wide" href="#/daily/2027-01-01">See the plan for 1 January →</a>}
    <Day key={date} date={date} />
    {!future && <Card title="Check-in">
      <Scale label="Mood" value={log.mood} onChange={set('mood')} faces={['😞','🙁','😐','🙂','😄']} />
      <Scale label="Energy" value={log.energy} onChange={set('energy')} />
      <div className="row">{num('sleep_hours', 'Sleep (hours)', { step: 0.25, max: 24 })}{num('weight', 'Weight (kg)', { step: 0.1, max: 499 })}</div>
      {text('reflection', 'Reflection')}
      <details className="more"><summary>More details</summary>
        <div className="checks">{ACTIVITIES.filter(([, , link]) => !planned.has(link)).map(([k, label]) => <Check key={k} label={label} checked={log[k]} onChange={set(k)} />)}</div>
        <div className="row">{num('walk_minutes', 'Walking (min)', { max: 1440 })}{num('walk_km', 'Distance (km)', { step: 0.1 })}{num('steps', 'Steps')}</div>
        <div className="row">{num('outdoor_minutes', 'Outdoors (min)', { max: 1440 })}
          <Field label={`Waist (${unit})`}><Num key={date + unit} step="0.1" value={log.waist_cm == null ? null : unit === 'in' ? U.round(log.waist_cm / 2.54) : log.waist_cm}
            onSave={v => saveLog(date, { waist_cm: v == null || v <= 0 ? null : unit === 'in' ? U.round(v * 2.54, 2) : v })} /></Field></div>
        <Field label="Feeling"><select value={log.emotion || ''} onChange={e => set('emotion')(e.target.value || null)}><option value="">Choose…</option>{EMOTIONS.map(e => <option key={e}>{e}</option>)}</select></Field>
        <Scale label="Stress" value={log.stress} onChange={set('stress')} />
        <Scale label="Overthinking" value={log.overthinking} onChange={set('overthinking')} />
        <Scale label="Mental clarity" value={log.clarity} onChange={set('clarity')} />
        <Scale label="Sleep quality" value={log.sleep_quality} onChange={set('sleep_quality')} />
        <div className="row">
          <Field label="Bedtime"><input type="time" value={log.bed_time?.slice(0, 5) || ''} onChange={e => set('bed_time')(e.target.value || null)} /></Field>
          <Field label="Wake-up"><input type="time" value={log.wake_time?.slice(0, 5) || ''} onChange={e => set('wake_time')(e.target.value || null)} /></Field>
        </div>
        {text('pain_notes', 'Pain or discomfort')}
        {text('notes', 'Notes')}
        {log.log_date && <button className="link" onClick={() => confirm('Delete the check-in for this date?') && remove('daily_logs', log)}>Delete this day’s check-in</button>}
      </details>
    </Card>}
  </>
}
