// Reading, checking, tracking and summarising plans.
import * as U from './util.js'

export const monthKey = m => m.slice(0, 7)
export const monthName = m => U.fmt(m.slice(0, 7) + '-01', { month: 'long', year: 'numeric' })
export const nextMonth = m => U.addDays(U.monthEnd(m.slice(0, 7) + '-01'), 1).slice(0, 7)
const lines = v => (Array.isArray(v) ? v : v ? [v] : []).map(x => typeof x === 'string' ? x : x?.title).filter(Boolean)

const LINKS = ['walk','pranayama','meditation','strength','journal','outdoors','social','reading','reflection','rest']
export function guess(title) {
  const s = title.toLowerCase()
  const has = re => re.test(s)
  if (has(/recovery day|rest day/)) return ['recovery', 'rest']
  if (has(/pranayama|breathing/)) return ['morning', 'pranayama']
  if (has(/meditat/)) return ['morning', 'meditation']
  if (has(/^strength|strength (workout|training)|^workout/)) return ['strength', 'strength']
  if (has(/\bwalk(ing)?\b/)) return ['morning', 'walk']
  if (has(/freshen|breakfast/)) return ['morning', null]
  if (has(/reflect/) && has(/evening|night|daily/)) return ['mind', 'reflection']
  if (has(/journal|^write/)) return ['mind', 'journal']
  if (has(/\bread(ing)?\b/)) return ['mind', 'reading']
  if (has(/outdoor|outside|new place|\bpark\b/)) return ['mind', 'outdoors']
  if (has(/friend|conversation|\bcall\b/)) return ['mind', 'social']
  return ['mind', null]
}

// ---------- plain text ----------
const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
function findDate(s, month) {
  let m = s.match(/\b(\d{4})-(\d\d)-(\d\d)\b/)
  if (m) return m[0]
  const name = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b\\.?'
  const head = '^(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\\b[\\s,.-]*)?(?:day\\s*\\d+[\\s,:()-]*)?'
  let mon, day
  if ((m = s.match(new RegExp(head + name + '\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b', 'i')))) [mon, day] = [m[1], m[2]]
  else if ((m = s.match(new RegExp(head + '(\\d{1,2})(?:st|nd|rd|th)?\\s+' + name, 'i')))) [day, mon] = [m[1], m[2]]
  else return null
  const mi = MONTHS.indexOf(mon.slice(0, 3).toLowerCase()) + 1, [y, pm] = month.split('-').map(Number)
  const year = mi === 12 && pm === 1 ? y - 1 : y
  return `${year}-${U.pad(mi)}-${U.pad(+day)}`
}

export function parseText(text, month) {
  const plan = { month, title: `${monthName(month)} plan`, objectives: [], milestones: [], workouts: [], weeks: [] }
  const unread = []
  let week = null, day = null, section = null, workout = null
  const newWeek = name => { week = { name, objectives: [], days: [] }; plan.weeks.push(week); day = null; section = null }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\*\*|__|`/g, '').replace(/^\s*#{1,6}\s*/, '').trim()
    if (!line || /^[-=_*]{3,}$/.test(line)) continue
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s*(?:\[[ xX]?\]\s*)?(.*)$/) || line.match(/^(?:\[[ xX]?\]|☐)\s*(.*)$/)
    const body = (bullet ? bullet[1] : line).trim()
    let m
    if (!bullet && (m = line.match(/^week\s*\d+\b.*$/i))) { newWeek(line.replace(/[:\s]+$/, '')); continue }
    if (!bullet && /^(monthly )?(objectives|goals)\b[^:]{0,30}:?$/i.test(line)) { section = week ? 'wo' : 'mo'; day = null; continue }
    if (!bullet && /^(monthly )?milestones\s*:?$/i.test(line)) { section = 'ms'; day = null; continue }
    if (!bullet && (m = line.match(/^(workout\s+[\w-]+)\b[^:]{0,40}:?$/i))) { workout = { name: m[1], exercises: [] }; plan.workouts.push(workout); section = 'wk'; day = null; continue }
    const date = body.length < 60 ? findDate(body, month) : null
    if (date) {
      if (!week) newWeek('Week 1')
      day = { date, recovery: /recovery|rest day/i.test(body), tasks: [] }; week.days.push(day); section = null; continue
    }
    if (!bullet && /^day\s*\d+\b/i.test(line)) { if (!week) newWeek('Week 1'); day = { recovery: /recovery|rest/i.test(line), tasks: [] }; week.days.push(day); section = null; continue }
    if (!body) continue
    if (section === 'mo') plan.objectives.push(body)
    else if (section === 'wo') week.objectives.push(body)
    else if (section === 'ms') plan.milestones.push(body)
    else if (section === 'wk' && (m = body.match(/^(.+?)\s*[:–—-]\s*(\d+)\s*(?:sets?\s*(?:of|x|×)?|x|×)\s*([^,;(]+)(?:[,;(]\s*(.*))?$/i)))
      workout.exercises.push({ name: m[1], sets: +m[2], reps: m[3].trim(), rest: m[4]?.match(/rest\s*[:]?\s*([\d-]+\s*(?:sec|s|min)\w*)/i)?.[1] || '', instructions: m[4] || '' })
    else if (day) {
      const mins = body.match(/(\d+)\s*[-–]?\s*(?:min|minute)/i), title = body.replace(/\.$/, '')
      const [type, link] = guess(title)
      day.tasks.push({ title, type, link, minutes: mins ? +mins[1] : null, ...(link === 'strength' && { workout: title.match(/workout\s+[\w-]+/i)?.[0] }) })
    } else unread.push(raw.trim())
  }
  return { plan, unread }
}

export function readInput(text, month) {
  const clean = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  if (!clean.startsWith('{')) {
    const start = clean.indexOf('```json')
    if (start < 0) return parseText(text, month)
    return readInput(clean.slice(start + 7, clean.indexOf('```', start + 7)), month)
  }
  try { return { plan: JSON.parse(clean), unread: [] } }
  catch (e) { throw new Error('This JSON has a mistake: ' + e.message) }
}

// Gives every week and day a date. Missing dates follow 7-day blocks: 1-7, 8-14, ...
export function normalise(input, fallbackMonth) {
  const month = /^\d{4}-(0[1-9]|1[0-2])/.test(input.month || '') ? input.month.slice(0, 7) : fallbackMonth
  const last = U.monthEnd(month + '-01')
  let cursor = month + '-01'
  const weeks = (Array.isArray(input.weeks) ? input.weeks : []).map((w, i) => {
    let next = w.start || (w.days?.[0]?.date) || cursor
    const days = (w.days || []).map(d => {
      const date = d.date || next
      next = /^\d{4}-\d\d-\d\d$/.test(date) ? U.addDays(date, 1) : next
      const seen = new Set()
      const tasks = (d.tasks || []).map(t => typeof t === 'string' ? { title: t } : t).filter(t => t?.title?.trim()).map(t => {
        const [ga, gl] = guess(t.title)
        let link = t.link === undefined ? gl : LINKS.includes(t.link) ? t.link : null
        if (seen.has(link)) link = null       // only one task a day can follow the same tracker field
        if (link) seen.add(link)
        const given = t.type || t.area
        const area = ['morning','strength','mind','recovery'].includes(given) ? given : given === 'evening' ? 'mind' : ga
        const minutes = Number(t.minutes) > 0 ? Math.min(1440, Math.round(Number(t.minutes))) : null
        const details = [t.workout && !String(t.title).includes(t.workout) && `Workout: ${t.workout}`, t.details].filter(Boolean).join('. ') || null
        return { title: String(t.title).trim(), type: area, link, minutes, details, workout: t.workout }
      })
      if (d.recovery && !tasks.some(t => t.link === 'rest')) tasks.unshift({ title: 'Recovery day: rest', type: 'recovery', link: 'rest', minutes: null, details: null })
      return { date, recovery: tasks.some(t => t.link === 'rest'), tasks }
    })
    const dates = days.map(d => d.date).filter(d => /^\d{4}-\d\d-\d\d$/.test(d)).sort()
    const start = w.start || dates[0] || cursor
    let end = w.end || dates.at(-1) || U.addDays(start, 6)
    if (!w.end && !dates.length && end > last) end = last
    cursor = U.addDays(end, 1)
    return { name: w.name || `Week ${i + 1}`, start, end, objectives: lines(w.objectives), days }
  })
  const workouts = (input.workouts || []).filter(w => w?.name).map(w => ({ name: String(w.name), exercises: (w.exercises || []).filter(e => e?.name) }))
  return { month, title: input.title || `${monthName(month)} plan`, objectives: lines(input.objectives), milestones: lines(input.milestones), workouts, weeks }
}

export function validate(plan) {
  const errors = [], warnings = [], real = d => /^\d{4}-\d\d-\d\d$/.test(d) && U.iso(U.parse(d)) === d
  const first = plan.month + '-01', last = U.monthEnd(first), min = plan.month === '2027-01' ? '2026-12-25' : first
  const days = plan.weeks.flatMap(w => w.days)
  if (!days.length) errors.push('No days were found. Each day needs a date line, then its tasks.')
  const seen = new Set()
  for (const d of days) {
    if (!real(d.date)) errors.push(`"${d.date}" is not a real date.`)
    else if (d.date < min || d.date > last) errors.push(`${d.date} is outside ${monthName(first)}.`)
    else if (seen.has(d.date)) errors.push(`${d.date} appears twice.`)
    seen.add(d.date)
    if (!d.tasks.length) warnings.push(`${d.date} has no tasks.`)
  }
  for (const w of plan.weeks) if (!real(w.start) || !real(w.end) || w.end < w.start) errors.push(`${w.name}: check its start and end dates.`)
    else if (w.days.some(d => d.date < w.start || d.date > w.end)) errors.push(`${w.name}: a day is outside the week dates.`)
  const missing = U.range(first, last).filter(d => !seen.has(d))
  if (days.length && missing.length) warnings.push(`${missing.length} day(s) of the month have no plan: ${missing.slice(0, 6).map(d => U.fmt(d)).join(', ')}${missing.length > 6 ? '…' : ''}`)
  const names = plan.workouts.map(w => w.name.toLowerCase())
  const lost = [...new Set(days.flatMap(d => d.tasks).map(t => t.workout).filter(w => w && !names.includes(w.toLowerCase())))]
  if (lost.length) warnings.push(`No exercise list for: ${lost.join(', ')}`)
  return { errors, warnings }
}

// Turns a checked plan into database rows. Ticks, notes and finished tasks move to the new version.
export function toRows(plan, data) {
  const month = plan.month + '-01', id = crypto.randomUUID()
  const old = data.plans.find(p => p.month === month && p.is_current)
  // Weeks before the 1st (your December foundation week) stay, unless the new plan has its own.
  if (old && !plan.weeks.some(w => w.days.some(d => d.date < month))) {
    const prev = toJson(data, old)
    const early = prev.weeks.filter(w => w.end < month)
    const names = new Set(plan.workouts.map(w => w.name.toLowerCase()))
    const used = early.flatMap(w => w.days).flatMap(d => d.tasks).map(t => (t.title + ' ' + (t.details || '')).toLowerCase())
    plan = { ...plan, weeks: [...early, ...plan.weeks],
      workouts: [...plan.workouts, ...prev.workouts.filter(w => !names.has(w.name.toLowerCase()) && used.some(u => u.includes(w.name.toLowerCase())))] }
  }
  const oldTasks = old ? data.plan_tasks.filter(t => t.plan_id === old.id) : []
  const oldWeeks = old ? data.plan_weeks.filter(w => w.plan_id === old.id) : []
  const key = t => t.task_date + '|' + t.title.toLowerCase().replace(/\W/g, '')
  const before = Object.fromEntries(oldTasks.map(t => [key(t), t])), used = new Set()
  const tasks = plan.weeks.flatMap(w => w.days).flatMap(d => d.tasks.map((t, position) => {
    const row = { id: crypto.randomUUID(), plan_id: id, task_date: d.date, position, title: t.title, area: t.type, link: t.link, minutes: t.minutes, details: t.details, status: 'pending', skip_reason: null, note: null }
    const o = before[key(row)]
    if (o) { used.add(o.id); Object.assign(row, { status: o.status, skip_reason: o.skip_reason, note: o.note }) }
    return row
  }))
  // never lose something you already finished, skipped or wrote on
  oldTasks.filter(o => !used.has(o.id) && (o.status !== 'pending' || o.note)).forEach(o => {
    const { id: _, plan_id, updated_at, user_id, ...rest } = o
    tasks.push({ ...rest, id: crypto.randomUUID(), plan_id: id, position: 100 + o.position })
  })
  const done = Object.fromEntries((old?.milestones || []).map(m => [m.title, m.done]))
  return {
    plans: [{ id, month, version: 1 + Math.max(0, ...data.plans.filter(p => p.month === month).map(p => p.version)), is_current: true, title: plan.title,
      objectives: plan.objectives, milestones: plan.milestones.map(title => ({ title, done: !!done[title] })), workouts: plan.workouts, created_at: new Date().toISOString() }],
    plan_weeks: plan.weeks.map((w, i) => ({ id: crypto.randomUUID(), plan_id: id, number: i + 1, name: w.name, start_date: w.start, end_date: w.end, objectives: w.objectives,
      reflection: oldWeeks.find(o => o.start_date === w.start)?.reflection ?? null })),
    plan_tasks: tasks,
  }
}

// Stored plan -> the same JSON shape used for import
export function toJson(data, p) {
  const tasks = data.plan_tasks.filter(t => t.plan_id === p.id).sort((a, b) => a.task_date.localeCompare(b.task_date) || a.position - b.position)
  return { month: monthKey(p.month), title: p.title, objectives: p.objectives, milestones: p.milestones.map(m => m.title), workouts: p.workouts,
    weeks: data.plan_weeks.filter(w => w.plan_id === p.id).sort((a, b) => a.number - b.number).map(w => {
      const inside = tasks.filter(t => t.task_date >= w.start_date && t.task_date <= w.end_date)
      return { name: w.name, start: w.start_date, end: w.end_date, objectives: w.objectives,
        days: [...new Set(inside.map(t => t.task_date))].map(date => ({ date, recovery: inside.some(t => t.task_date === date && t.link === 'rest'),
          tasks: inside.filter(t => t.task_date === date).map(t => ({ title: t.title, type: t.area, link: t.link, minutes: t.minutes, details: t.details })) })) }
    }) }
}

// ---------- tracking: the daily tracker is the record of what you did ----------
const FIELD = { walk: 'walk_minutes', pranayama: 'pranayama_done', meditation: 'meditation_done', strength: 'strength_done', journal: 'journal_done', outdoors: 'outdoor_minutes', social: 'social_done', reflection: 'reflection', rest: 'rest_day' }
export const readingHabit = data => data.habits.find(h => !h.source && /read/i.test(h.name))
export function taskState(t, data, logs = U.logMap(data), entries = U.entryMap(data)) {
  if (t.status === 'skipped') return 'skipped'
  const log = logs[t.task_date]
  if (t.link === 'reading') { const h = readingHabit(data); return (h ? entries[h.id + t.task_date] === 'done' : t.status === 'done') ? 'done' : 'pending' }
  if (t.link === 'walk') { const m = log?.walk_minutes || 0; return m && m >= (t.minutes || 1) ? 'done' : m ? 'partial' : 'pending' }
  if (t.link === 'reflection' && t.status === 'done') return 'done'
  if (FIELD[t.link]) return log?.[FIELD[t.link]] ? 'done' : 'pending'
  return t.status === 'done' ? 'done' : 'pending'
}
export function progress(tasks, data) {
  const logs = U.logMap(data), entries = U.entryMap(data)
  const s = tasks.map(t => taskState(t, data, logs, entries))
  const done = U.count(s, x => x === 'done'), skipped = U.count(s, x => x === 'skipped'), total = s.length - skipped
  return { done, total, skipped, pct: total ? Math.round(done / total * 100) : null }
}
export const currentTasks = data => { const ids = new Set(data.plans.filter(p => p.is_current).map(p => p.id)); return data.plan_tasks.filter(t => ids.has(t.plan_id)) }

export function summary(data, from, to, withNotes = true) {
  const tasks = currentTasks(data).filter(t => t.task_date >= from && t.task_date <= to), logs = U.logMap(data), entries = U.entryMap(data)
  const rows = U.between(data.daily_logs, from, to)
  const planned = k => tasks.filter(t => t.link === k && t.status !== 'skipped')
  const ratio = k => ({ planned: planned(k).length, done: U.count(planned(k), t => taskState(t, data, logs, entries) === 'done') })
  const mid = U.addDays(from, Math.floor(U.diffDays(from, to) / 2))
  const change = k => ({ average: U.avg(rows, k), firstHalf: U.avg(U.between(rows, from, mid), k), secondHalf: U.avg(U.between(rows, U.addDays(mid, 1), to), k) })
  const mind = tasks.filter(t => t.area === 'mind')
  const out = {
    period: { from, to, summaryMadeOn: U.today() },
    walkingMinutes: { planned: planned('walk').reduce((a, t) => a + (t.minutes || 0), 0), done: rows.reduce((a, r) => a + (r.walk_minutes || 0), 0) },
    strengthWorkouts: { planned: planned('strength').length, done: U.count(rows, r => r.strength_done) },
    meditation: ratio('meditation'), pranayama: ratio('pranayama'),
    mentalTasks: progress(mind, data), allTasks: progress(tasks, data),
    energy: change('energy'), mood: change('mood'), sleepHours: change('sleep_hours'), weightKg: change('weight'),
  }
  if (withNotes) out.difficultiesAndNotes = [
    ...tasks.filter(t => t.status === 'skipped').map(t => `${t.task_date} skipped "${t.title}"${t.skip_reason ? ': ' + t.skip_reason : ''}`),
    ...tasks.filter(t => t.note).map(t => `${t.task_date} note on "${t.title}": ${t.note}`),
    ...rows.filter(r => r.pain_notes).map(r => `${r.log_date} pain: ${r.pain_notes}`),
    ...data.plan_weeks.filter(w => w.reflection && w.start_date <= to && w.end_date >= from && data.plans.some(p => p.id === w.plan_id && p.is_current)).map(w => `${w.name} reflection: ${w.reflection}`),
    ...data.reviews.filter(r => r.period_start >= from && r.period_start <= to).flatMap(r => Object.entries(r.answers).filter(([, v]) => v).map(([k, v]) => `${r.kind} review (${k}): ${v}`)),
  ]
  return out
}

export function summaryText(s) {
  const r = x => `${x.done} of ${x.planned}`, c = x => x.average == null ? 'no entries' : `${x.average} (first half ${x.firstHalf ?? '-'}, second half ${x.secondHalf ?? '-'})`
  return [`My progress, ${s.period.from} to ${s.period.to} (made on ${s.period.summaryMadeOn})`,
    `Walking: ${s.walkingMinutes.done} of ${s.walkingMinutes.planned} planned minutes`, `Strength workouts: ${r(s.strengthWorkouts)}`,
    `Meditation: ${r(s.meditation)} days`, `Pranayama: ${r(s.pranayama)} days`,
    `Mental wellbeing tasks: ${s.mentalTasks.done} of ${s.mentalTasks.total}`, `All tasks: ${s.allTasks.done} of ${s.allTasks.total}, ${s.allTasks.skipped} skipped`,
    `Energy (1-5): ${c(s.energy)}`, `Mood (1-5): ${c(s.mood)}`, `Sleep (hours): ${c(s.sleepHours)}`, `Weight (kg): ${c(s.weightKg)}`,
    ...(s.difficultiesAndNotes ? ['Difficulties and notes:', ...(s.difficultiesAndNotes.length ? s.difficultiesAndNotes.map(x => '- ' + x) : ['- none written'])] : [])].join('\n')
}

export function aiPrompt(month, s) {
  const example = { month, title: 'Plan title', objectives: ['...'], milestones: ['...'], workouts: [{ name: 'Workout A', exercises: [{ name: 'Chair squat', sets: 2, reps: '8', rest: '60 sec', instructions: '...', care: '...' }] }],
    weeks: [{ name: 'Week 1', objectives: ['...'], days: [{ date: month + '-01', recovery: false, tasks: [{ title: '20-minute walk', type: 'morning', link: 'walk', minutes: 20 }, { title: 'Strength: Workout A', type: 'strength', link: 'strength', workout: 'Workout A' }] }] }] }
  return `Make my physical, mental and emotional wellbeing plan for ${monthName(month + '-01')}.
I am a beginner. My equipment is two 2 kg dumbbells. Base the plan on my real progress below, not on the old targets.
Keep it gentle, include recovery days, and do not give a medical diagnosis. Ask me first if something about pain or health is unclear.

${s ? summaryText(s) : '(No progress recorded yet.)'}

When the plan is ready, reply with ONLY JSON in this shape, with every date of the month:
${JSON.stringify(example, null, 1)}
type: morning, strength, mind (use for evening tasks) or recovery. link: walk, pranayama, meditation, strength, journal, outdoors, social, reading, reflection, rest or null. Use each link at most once per day.`
}
