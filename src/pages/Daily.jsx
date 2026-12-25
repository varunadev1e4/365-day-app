import { useStore, saveLog, save, remove } from '../lib/store.js'
import * as U from '../lib/util.js'
import { Card, Field, Input, Num, Check, Scale, Empty } from '../ui/kit.jsx'
import { JournalForm, Entry } from './Journal.jsx'
import { DayPlan } from './Plans.jsx'

const MOODS = ['😞','🙁','😐','🙂','😄'], ENERGY = ['🪫','🐢','🚶','🏃','⚡']
const EMOTIONS = ['Calm','Happy','Hopeful','Grateful','Excited','Tired','Anxious','Sad','Angry','Lonely','Mixed']

export default function Daily({ param }) {
  const { data } = useStore()
  const t = U.today()
  const date = /^\d{4}-\d\d-\d\d$/.test(param || '') && param <= t ? param : t
  const log = data.daily_logs.find(l => l.log_date === date) || {}
  const unit = data.profiles[0]?.waist_unit || 'cm'
  const set = k => v => saveLog(date, { [k]: v })
  const go = d => { location.hash = '#/daily/' + d }
  const num = (k, label, extra) => <Field label={label}><Num key={date + k} value={log[k]} onSave={set(k)} {...extra} /></Field>
  const text = (k, label, placeholder) => <Field label={label}><Input area key={date + k} value={log[k]} onSave={set(k)} placeholder={placeholder} /></Field>
  const check = (k, label) => <Check label={label} checked={log[k]} onChange={set(k)} />
  const sessions = data.workout_sessions.filter(s => s.log_date === date)
  const names = Object.fromEntries(data.exercises.map(e => [e.id, e.name]))

  return <>
    <div className="daybar card yellow">
      <button className="btn" onClick={() => go(U.addDays(date, -1))} aria-label="Previous day">←</button>
      <div><h1>{date === t ? 'Today' : U.fmt(date, { weekday: 'long' })}</h1>
        <input type="date" value={date} max={t} onChange={e => e.target.value && go(e.target.value)} aria-label="Pick a date" /></div>
      <button className="btn" disabled={date >= t} onClick={() => go(U.addDays(date, 1))} aria-label="Next day">→</button>
    </div>
    <p className="hint center">Fill what you like. Each answer saves by itself.</p>
    <DayPlan date={date} />
    <div className="cols">
      <Card title="💗 Feelings" color="tint-pink">
        <Scale label="Mood" value={log.mood} onChange={set('mood')} faces={MOODS} />
        <Scale label="Energy" value={log.energy} onChange={set('energy')} faces={ENERGY} />
        <Field label="Emotional state"><select value={log.emotion || ''} onChange={e => set('emotion')(e.target.value || null)}><option value="">Choose…</option>{EMOTIONS.map(e => <option key={e}>{e}</option>)}</select></Field>
        <div className="checks">{check('social_done', 'Met or talked with someone')}{check('enjoyed_done', 'Did something I enjoy')}</div>
        {num('outdoor_minutes', 'Time outdoors (min)')}
        {text('reflection', 'Reflection', 'Anything on your heart?')}
      </Card>
      <Card title="🧠 Mind" color="tint-lilac">
        <div className="checks">{check('meditation_done', 'Meditation')}{check('pranayama_done', 'Pranayama')}{check('journal_done', 'Journaling')}</div>
        <div className="row">{num('meditation_minutes', 'Meditation (min)')}{num('pranayama_minutes', 'Pranayama (min)')}</div>
        <Scale label="Mental clarity" value={log.clarity} onChange={set('clarity')} />
        <Scale label="Stress" value={log.stress} onChange={set('stress')} />
        <Scale label="Overthinking" value={log.overthinking} onChange={set('overthinking')} />
      </Card>
      <Card title="🏃 Body" color="tint-blue">
        <div className="row">{num('weight', 'Weight (kg)', { step: 0.1, max: 499 })}
          <Field label={`Waist (${unit})`}><Num key={date + unit} step="0.1" value={log.waist_cm == null ? null : unit === 'in' ? U.round(log.waist_cm / 2.54) : log.waist_cm}
            onSave={v => saveLog(date, { waist_cm: v == null || v <= 0 ? null : unit === 'in' ? U.round(v * 2.54, 2) : v })} /></Field></div>
        <Field label={`Walking minutes: ${log.walk_minutes ?? 0}`}><input type="range" min="0" max="180" step="5" value={log.walk_minutes || 0} onChange={e => set('walk_minutes')(Number(e.target.value))} /></Field>
        <div className="row">{num('walk_minutes', 'Exact minutes', { max: 1440 })}{num('walk_km', 'Distance (km)', { step: 0.1 })}{num('steps', 'Steps')}</div>
        <div className="checks">{check('strength_done', 'Strength training')}{check('rest_day', 'Rest or recovery day 😌')}</div>
        <div className="row"><Field label="Workout name"><Input key={date} value={log.workout_name} onSave={set('workout_name')} /></Field>{num('exercise_minutes', 'Exercise (min)', { max: 1440 })}</div>
        <p className="label">Exercises, sets and reps</p>
        {sessions.map(s => <div className="mini" key={s.id}><b>{s.name}</b>
          <ul>{data.session_sets.filter(x => x.session_id === s.id).sort((a, b) => a.set_no - b.set_no).map(x => <li key={x.id}>{names[x.exercise_id]}: set {x.set_no} · {x.reps != null && `${x.reps} reps`} {x.weight != null && `· ${x.weight} kg`} {x.seconds != null && `· ${x.seconds} s`}</li>)}</ul></div>)}
        <a className="btn" href={'#/history/log/' + date}>+ Add exercises</a>
        {text('pain_notes', 'Pain or discomfort', 'Where, and when?')}
      </Card>
      <Card title="🌙 Sleep and notes" color="tint-yellow">
        {num('sleep_hours', 'Sleep (hours)', { step: 0.25, max: 24 })}
        <Scale label="Sleep quality" value={log.sleep_quality} onChange={set('sleep_quality')} />
        <div className="row">
          <Field label="Bedtime"><input type="time" value={log.bed_time?.slice(0, 5) || ''} onChange={e => set('bed_time')(e.target.value || null)} /></Field>
          <Field label="Wake-up"><input type="time" value={log.wake_time?.slice(0, 5) || ''} onChange={e => set('wake_time')(e.target.value || null)} /></Field>
        </div>
        {text('notes', 'Notes about the day')}
      </Card>
    </div>
    <Card title="📓 Journal for this day">
      <JournalForm date={date} key={date} />
      {data.journal_entries.filter(j => j.log_date === date).map(j => <Entry key={j.id} j={j} />)}
    </Card>
    {log.log_date && <button className="btn danger" onClick={() => confirm('Delete the daily record for this date? Workouts and journal entries stay.') && remove('daily_logs', log)}>Delete this day’s record</button>}
  </>
}
