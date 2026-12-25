// One place for all data. Supabase is the real database.
// Unsent changes wait in a small queue on the device until the network returns.
import { useSyncExternalStore } from 'react'
import { sb, DEMO } from './supabase.js'
import { seedPayload } from './defaults.js'
import { demoData } from './demo.js'
import { YEAR_START, addDays } from './util.js'
import { januaryPlan } from './january.js'
import { normalise, toRows } from './plan.js'

export const TABLES = ['profiles','daily_logs','exercises','routines','workout_sessions','session_sets','habits','habit_entries','goals','journal_entries','reviews','plans','plan_weeks','plan_tasks']
const KEY = {
  profiles: ['user_id'], daily_logs: ['user_id','log_date'], habit_entries: ['user_id','habit_id','log_date'], reviews: ['user_id','kind','period_start'],
}
const keyCols = t => KEY[t] || ['id']
const same = (t, a, b) => keyCols(t).every(k => k === 'user_id' || a[k] === b[k])
const empty = () => Object.fromEntries(TABLES.map(t => [t, []]))

let state = { data: empty(), ready: false, status: 'saved', lastSync: null, error: '', locked: false }
let userId = 'demo', queue = [], flushing = false, channel = null, timer = null
const subs = new Set()
const set = patch => { state = { ...state, ...patch }; subs.forEach(f => f()) }
export const useStore = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => state)
export const getState = () => state

const qKey = () => 'queue:' + userId
const saveQueue = () => { if (!DEMO) try { localStorage.setItem(qKey(), JSON.stringify(queue)) } catch {} }

function apply(data, op) {
  const { table: t, row, type } = op
  const out = { ...data }
  if (type === 'delete') {
    out[t] = data[t].filter(r => !same(t, r, row))
    if (t === 'workout_sessions') out.session_sets = data.session_sets.filter(s => s.session_id !== row.id)
    if (t === 'exercises') out.session_sets = data.session_sets.filter(s => s.exercise_id !== row.id)
    if (t === 'habits') out.habit_entries = data.habit_entries.filter(s => s.habit_id !== row.id)
  } else {
    const i = data[t].findIndex(r => same(t, r, row))
    out[t] = i < 0 ? [...data[t], row] : data[t].map((r, j) => j === i ? { ...r, ...row } : r)
  }
  return out
}

function push(op) {
  set({ data: apply(state.data, op) })
  if (DEMO) return set({ lastSync: new Date() })
  // merge with a waiting change to the same record (never with the one being sent now)
  // only the newest change for that record can be merged, so a delete in between keeps its order
  const i = queue.findLastIndex(q => q.table === op.table && same(op.table, q.row, op.row))
  if (i >= 0 && !(flushing && i === 0) && op.type === 'upsert' && queue[i].type === 'upsert') queue[i] = { ...op, row: { ...queue[i].row, ...op.row } }
  else queue.push(op)
  saveQueue(); set({ status: 'saving' })
  clearTimeout(timer); timer = setTimeout(flush, 500)
}

export function save(table, row) {
  const r = { ...row }
  if (!keyCols(table).includes('user_id') && !r.id) r.id = crypto.randomUUID()
  if (keyCols(table).includes('user_id')) r.user_id = userId
  push({ type: 'upsert', table, row: r })
  return r
}
// Publishing needs the internet: the whole plan is saved in one step, or not at all.
export async function publishPlan(plan, onlyIfNew = false) {
  if (!DEMO) {
    await refresh()
    if (queue.length) throw new Error('Some changes are still waiting to sync. Check the internet and try again.')
  }
  const rows = toRows(plan, state.data)
  if (DEMO) {
    const data = { ...state.data }
    data.plans = [...data.plans.map(p => p.month === rows.plans[0].month ? { ...p, is_current: false } : p), ...rows.plans]
    data.plan_weeks = [...data.plan_weeks, ...rows.plan_weeks]
    data.plan_tasks = [...data.plan_tasks, ...rows.plan_tasks]
    return set({ data })
  }
  const { error } = await sb.rpc('publish_plan', { p: rows, p_only_if_new: onlyIfNew })
  if (error) throw error
  await refresh()
}

export const remove = (table, row) => push({ type: 'delete', table, row })
export const saveLog = (date, patch) => save('daily_logs', { log_date: date, ...patch })

const isLocked = async () => {
  const { data, error } = await sb.rpc('pin_status')
  if (error) throw error
  return !data.unlocked
}

export async function flush() {
  if (!sb || flushing || state.locked) return
  if (!queue.length) return set({ status: navigator.onLine ? 'saved' : 'offline' })
  if (!navigator.onLine) return set({ status: 'offline' })
  flushing = true; set({ status: 'saving' })
  const mine = queue   // if the app locks or signs out while sending, leave the saved queue alone
  try {
    if (await isLocked()) { set({ locked: true }); return }
    while (queue.length) {
      const { table, type, row } = queue[0]
      let q
      if (type === 'delete') {
        q = sb.from(table).delete()
        for (const k of keyCols(table)) q = q.eq(k, k === 'user_id' ? userId : row[k])
      } else q = sb.from(table).upsert(row, { onConflict: keyCols(table).join(',') })
      const { error } = await q
      if (mine !== queue) return
      if (error) {
        // a value the database refuses would block the queue for ever: drop it and say so
        if (/^(22|23)/.test(error.code || '')) set({ error: `One change could not be saved: ${error.message}` })
        else throw error
      }
      queue.shift(); saveQueue()
    }
    set({ status: 'saved', lastSync: new Date() })
  } catch (e) {
    set({ status: navigator.onLine ? 'error' : 'offline' })
    timer = setTimeout(flush, 10000)
  } finally { flushing = false }
}

async function fetchAll(table) {
  const out = []
  for (let from = 0; ; from += 1000) {
    let q = sb.from(table).select('*')
    for (const k of keyCols(table)) q = q.order(k)
    const { data, error } = await q.range(from, from + 999)
    if (error) throw error
    out.push(...data)
    if (data.length < 1000) return out
  }
}

// Anything dated before 2027 stays in the database but is not shown (journal writing is kept).
function visible(data) {
  const from = rows => rows.filter(r => r.log_date >= YEAR_START)
  const sessions = from(data.workout_sessions), ids = new Set(sessions.map(s => s.id))
  return { ...data, daily_logs: from(data.daily_logs), habit_entries: from(data.habit_entries), workout_sessions: sessions,
    session_sets: data.session_sets.filter(s => ids.has(s.session_id)),
    plan_tasks: data.plan_tasks.filter(t => t.task_date >= YEAR_START),
    plan_weeks: data.plan_weeks.filter(w => w.end_date >= YEAR_START),
    reviews: data.reviews.filter(r => addDays(r.period_start, r.kind === 'week' ? 6 : 27) >= YEAR_START) }
}

export async function refresh() {
  if (!sb || state.locked) return
  await flush()
  try {
    const rows = await Promise.all(TABLES.map(fetchAll))
    // a locked session reads empty tables, so check before trusting the result
    if (await isLocked()) return set({ locked: true })
    let data = Object.fromEntries(TABLES.map((t, i) => [t, rows[i]]))
    queue.forEach(op => { data = apply(data, op) })
    set({ data: visible(data), ready: true, lastSync: new Date(), status: queue.length ? state.status : 'saved' })
  } catch (e) {
    set({ status: navigator.onLine ? 'error' : 'offline', error: state.ready ? state.error : 'Could not load your data. Check the internet and try again.' })
  }
}

let pending
const soon = () => { clearTimeout(pending); pending = setTimeout(refresh, 800) }

export async function start(uid) {
  stop()
  if (DEMO) {
    set({ data: demoData(), ready: true, lastSync: new Date() })
    return publishPlan(normalise(januaryPlan(), '2027-01'))
  }
  userId = uid
  try { queue = JSON.parse(localStorage.getItem(qKey())) || [] } catch { queue = [] }
  set({ locked: false, error: '' })
  await refresh()
  if (state.ready && !state.data.profiles.length) {
    const { error } = await sb.rpc('seed_defaults', { p: seedPayload() })
    if (error) set({ error: error.message }); else await refresh()
  }
  if (state.ready && !state.data.plans.some(p => p.month === '2027-01-01'))
    await publishPlan(normalise(januaryPlan(), '2027-01'), true).catch(e => set({ error: 'Could not add the January plan: ' + e.message }))
  channel = sb.channel('sync').on('postgres_changes', { event: '*', schema: 'public' }, soon).subscribe()
  addEventListener('online', refresh); addEventListener('focus', soon)
}

export function stop() {
  if (channel) sb.removeChannel(channel)
  channel = null; clearTimeout(timer); clearTimeout(pending)
  removeEventListener('online', refresh); removeEventListener('focus', soon)
  queue = []
  set({ data: empty(), ready: false, status: 'saved', locked: false, error: '' })
}

export const dropQueue = () => { queue = []; saveQueue() }
export const clearError = () => set({ error: '' })
