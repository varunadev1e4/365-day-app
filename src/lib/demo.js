// Made-up sample data, used only in the preview build.
import { seedPayload } from './defaults.js'
import { addDays, today, range } from './util.js'
import { TABLES } from './store.js'

export function demoData() {
  const d = { ...Object.fromEntries(TABLES.map(t => [t, []])), ...seedPayload() }
  const t = today(), start = addDays(t, -44)
  d.profiles[0].baseline_date = start
  d.habits.forEach(h => { h.start_date = start })
  range(start, t).forEach((date, i) => {
    if (i % 11 === 7) return
    const w = (n, m) => (i * n) % m
    d.daily_logs.push({ log_date: date, weight: Math.round((92 - i * 0.07 + w(3, 5) * 0.1) * 10) / 10,
      waist_cm: i % 7 === 0 ? 104 - i * 0.07 : null, walk_minutes: 20 + Math.floor(i / 3) + w(7, 9), walk_km: 1.4 + w(5, 8) / 10,
      strength_done: i % 3 === 0, rest_day: i % 7 === 6, meditation_done: w(5, 7) < 5, meditation_minutes: 10,
      pranayama_done: w(3, 7) < 5, journal_done: i % 2 === 0, social_done: i % 3 === 1, outdoor_minutes: w(4, 5) * 10,
      mood: Math.min(5, 2 + Math.floor(i / 20) + w(3, 2)), energy: Math.min(5, 1 + Math.floor(i / 14) + w(5, 2)),
      sleep_hours: 9 - Math.min(1.5, i / 30) + w(3, 3) / 4, sleep_quality: 3 })
    d.habits.filter(h => !h.source).forEach(h => { if (w(h.position + 2, 7) < 5) d.habit_entries.push({ habit_id: h.id, log_date: date, status: 'done' }) })
  })
  const squat = d.exercises[0]
  for (let i = 0; i < 6; i++) {
    const s = { id: 's' + i, log_date: addDays(start, i * 7), name: 'Beginner full body', minutes: 20 + i }
    d.workout_sessions.push(s)
    d.session_sets.push({ id: 'set' + i, session_id: s.id, exercise_id: squat.id, set_no: 1, reps: 8 + i })
  }
  d.journal_entries.push({ id: 'j1', log_date: t, category: 'Gratitude', body: 'Sample entry: the evening walk felt easy today.', tags: ['walk'] })
  d.goals.push({ id: 'g1', category: 'physical', title: 'Walk 45 minutes at one go', metric: 'walk_minutes', start_value: 20, target_value: 45, unit: 'min', start_date: start, target_date: '2027-06-30', milestones: [{ title: '30 minutes', done: true }, { title: '40 minutes', done: false }] })
  return d
}
