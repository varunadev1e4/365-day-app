export const pad = n => String(n).padStart(2, '0')
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12) }
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d) }
export const today = () => iso(new Date())
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5)
export const YEAR_START = '2027-01-01', YEAR_END = '2027-12-31'
// The app begins on 1 January: older dates are never shown.
export const notBefore = d => d < YEAR_START ? YEAR_START : d
export const range = (a, b) => Array.from({ length: Math.max(0, diffDays(a, b) + 1) }, (_, i) => addDays(a, i))
export const fmt = (s, o = { day: 'numeric', month: 'short' }) => parse(s).toLocaleDateString('en-IN', o)
export const weekStart = s => addDays(s, -((parse(s).getDay() + 6) % 7))
export const monthStart = s => s.slice(0, 8) + '01'
export const monthEnd = s => { const d = parse(s); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)) }

const nums = (rows, k) => rows.map(r => r[k]).filter(v => v != null && v !== '').map(Number)
export const round = (v, d = 1) => v == null ? null : Math.round(v * 10 ** d) / 10 ** d
export const avg = (rows, k) => { const a = nums(rows, k); return a.length ? round(a.reduce((x, y) => x + y, 0) / a.length) : null }
export const sum = (rows, k) => { const a = nums(rows, k); return a.length ? round(a.reduce((x, y) => x + y, 0), 2) : null }
export const count = (rows, f) => rows.filter(f).length
export const latest = (logs, k) => [...logs].sort((a, b) => b.log_date.localeCompare(a.log_date)).find(r => r[k] != null)?.[k] ?? null
export const show = (v, unit = '') => v == null ? '–' : `${v}${unit}`

export const logMap = data => Object.fromEntries(data.daily_logs.map(l => [l.log_date, l]))
export const between = (rows, a, b) => rows.filter(r => r.log_date >= a && r.log_date <= b)

// A day is "complete" when body, mind, heart and sleep all have something.
export function dayStatus(log, date) {
  if (date > today()) return 'future'
  const has = (...k) => k.some(x => log?.[x] != null && log[x] !== '' && log[x] !== false)
  const n = [has('weight','walk_minutes','strength_done','rest_day'), has('meditation_done','pranayama_done','clarity','stress','journal_done'),
    has('mood','energy','emotion'), has('sleep_hours','sleep_quality')].filter(Boolean).length
  if (n === 4) return 'full'
  if (log && Object.entries(log).some(([k, v]) => !['id','user_id','log_date','updated_at'].includes(k) && v != null && v !== false && v !== '')) return 'part'
  return date === today() ? 'today' : 'empty'
}

const truthy = { walk_minutes: v => v > 0, outdoor_minutes: v => v > 0 }
// returns 'done' | 'skipped' | null
export function habitState(h, date, logs, entries) {
  const e = entries[h.id + date]
  if (e === 'skipped') return 'skipped'
  if (h.source) {
    const l = logs[date]
    if (l && (truthy[h.source] ?? Boolean)(l[h.source])) return 'done'
    if (h.source === 'strength_done' && l?.rest_day) return 'skipped'
    return null
  }
  return e === 'done' ? 'done' : null
}
export const entryMap = data => Object.fromEntries(data.habit_entries.map(e => [e.habit_id + e.log_date, e.status]))
const startOf = h => h.start_date || YEAR_START

// Skipped days and rest days never count against you.
export function habitPct(h, a, b, logs, entries) {
  const from = a > startOf(h) ? a : startOf(h), to = b < today() ? b : today()
  const days = range(from, to)
  if (!days.length) return null
  const states = days.map(d => habitState(h, d, logs, entries))
  const done = count(states, s => s === 'done'), skipped = count(states, s => s === 'skipped')
  const expected = (days.length - skipped) * h.per_week / 7
  return expected <= 0 ? null : Math.min(100, Math.round(done / Math.max(1, expected) * 100))
}

// Daily habits count days. "N times a week" habits count weeks that met the goal.
export function streak(h, logs, entries) {
  const t = today(); let n = 0
  if (h.per_week === 7) {
    for (let d = t; d >= startOf(h); d = addDays(d, -1)) {
      const s = habitState(h, d, logs, entries)
      if (s === 'done') n++
      else if (s !== 'skipped' && d !== t) break
    }
    return { n, unit: 'day' }
  }
  for (let w = weekStart(t); w >= weekStart(startOf(h)); w = addDays(w, -7)) {
    const states = range(w, addDays(w, 6)).map(d => habitState(h, d, logs, entries))
    const need = Math.max(0, h.per_week - count(states, s => s === 'skipped'))
    if (count(states, s => s === 'done') >= need) n++
    else if (w !== weekStart(t)) break
  }
  return { n, unit: 'week' }
}

export function periodStats(data, a, b) {
  if (a < YEAR_START && b >= YEAR_START) a = YEAR_START   // December practice days are not part of 2027
  const rows = between(data.daily_logs, a, b), logs = logMap(data), entries = entryMap(data)
  const to = b < today() ? b : today(), elapsed = range(a > YEAR_START || a > to ? a : YEAR_START, to).length || range(a, to).length
  const pcts = data.habits.filter(h => h.status === 'active').map(h => habitPct(h, a, b, logs, entries)).filter(v => v != null)
  const pct = k => elapsed ? Math.round(count(rows, r => r[k]) / elapsed * 100) : null
  return {
    weight: avg(rows, 'weight'), waist: avg(rows, 'waist_cm'), energy: avg(rows, 'energy'), mood: avg(rows, 'mood'),
    sleep: avg(rows, 'sleep_hours'), walkMin: sum(rows, 'walk_minutes'), walkKm: sum(rows, 'walk_km'),
    strength: count(rows, r => r.strength_done), meditation: pct('meditation_done'), pranayama: pct('pranayama_done'),
    habits: pcts.length ? Math.round(pcts.reduce((x, y) => x + y, 0) / pcts.length) : null,
    logged: count(rows, r => !['empty','today','future'].includes(dayStatus(r, r.log_date))),
  }
}
