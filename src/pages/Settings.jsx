import { useState } from 'react'
import { useStore, save, TABLES, refresh, getState, dropQueue, flush } from '../lib/store.js'
import { sb, DEMO } from '../lib/supabase.js'
import { today } from '../lib/util.js'
import { Card, Field, Input, Num } from '../ui/kit.jsx'

const download = (name, text, type) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
// Text starting with = + - @ is marked as text, so a spreadsheet will not run it as a formula.
const cell = v => { if (v == null) return ''; let s = typeof v === 'object' ? JSON.stringify(v) : String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
const csv = rows => { const cols = [...new Set(rows.flatMap(Object.keys))].filter(c => c !== 'user_id'); return [cols.join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\n') }

export default function Settings({ theme, setTheme, onLock, onSignOut }) {
  const { data, lastSync, status } = useStore()
  const p = data.profiles[0] || {}
  const [msg, setMsg] = useState(''), [table, setTable] = useState('daily_logs'), [pins, setPins] = useState({ old: '', next: '', del: '' }), [sure, setSure] = useState('')
  const set = k => v => save('profiles', { ...p, [k]: v })
  const pin = k => <input type="password" inputMode="numeric" autoComplete="off" maxLength={8} value={pins[k]} onChange={e => setPins({ ...pins, [k]: e.target.value.replace(/\D/g, '') })} />
  const answers = { ok: 'Done ✓', wrong: 'Current PIN is wrong.', locked: 'Locked. Unlock the app again or wait 15 minutes.', invalid: 'PIN must be 4 to 8 digits.' }

  const backup = () => download(`tracker-backup-${today()}.json`, JSON.stringify({ app: 'tracker365', version: 1, data }, null, 1), 'application/json')
  const restore = async e => {
    const file = e.target.files[0]; e.target.value = ''
    if (!file) return
    if (DEMO) return setMsg('Restore works in the real app, not the preview.')
    try {
      const j = JSON.parse(await file.text())
      if (j.app !== 'tracker365' || !j.data) throw new Error('This is not a backup from this app.')
      if (!confirm('Restore replaces ALL current data with this file. Continue?')) return
      await flush()
      const { error } = await sb.rpc('restore_data', { p: j.data })
      if (error) throw error
      dropQueue(); await refresh(); setMsg('Restore complete ✓')
    } catch (err) { setMsg('Restore failed, nothing was changed. ' + err.message) }
  }
  const changePin = async e => {
    e.preventDefault()
    if (DEMO) return setMsg('PIN works in the real app, not the preview.')
    const { data: r, error } = await sb.rpc('change_pin', { p_old: pins.old, p_new: pins.next })
    setMsg(error ? error.message : answers[r]); setPins({ ...pins, old: '', next: '' })
  }
  const wipe = async e => {
    e.preventDefault()
    if (DEMO) return setMsg('Delete works in the real app, not the preview.')
    if (sure !== 'DELETE') return setMsg('Type DELETE to confirm.')
    dropQueue()
    const { data: r, error } = await sb.rpc('delete_all_data', { p_pin: pins.del })
    if (error || r !== 'ok') return setMsg(error?.message || answers[r])
    setMsg('All your data is deleted.'); onSignOut()
  }

  return <>
    <h1>Settings</h1>
    {msg && <div className="card yellow" role="status">{msg}</div>}
    <Card title="Cloud sync" color="mint"><p>Status: <b>{status}</b></p><p>Last successful sync: <b>{lastSync ? lastSync.toLocaleString('en-IN') : 'not yet'}</b></p>{!DEMO && <button className="btn" onClick={() => refresh()}>Sync now</button>}</Card>
    <Card title="Starting point (baseline)">
      <div className="row">
        <Field label="Date"><input type="date" value={p.baseline_date || ''} onChange={e => e.target.value && set('baseline_date')(e.target.value)} /></Field>
        <Field label="Weight (kg)"><Num step="0.1" min="1" value={p.weight} onSave={set('weight')} /></Field>
        <Field label="Waist (cm)"><Num step="0.1" min="1" value={p.waist_cm} onSave={set('waist_cm')} /></Field>
        <Field label="Sleep (hours)"><Num step="0.25" max="24" value={p.sleep_hours} onSave={set('sleep_hours')} /></Field>
        <Field label="Energy (1–5)"><Num min="1" max="5" value={p.energy} onSave={set('energy')} /></Field>
        <Field label="Mood (1–5)"><Num min="1" max="5" value={p.mood} onSave={set('mood')} /></Field>
        <Field label="Walking (min)"><Num value={p.walk_minutes} onSave={set('walk_minutes')} /></Field>
        <Field label="Fitness level"><Input value={p.fitness_level} onSave={set('fitness_level')} /></Field>
        <Field label="Equipment"><Input value={p.equipment} onSave={set('equipment')} /></Field>
      </div>
    </Card>
    <Card title="Look">
      <div className="row"><Field label="Theme"><select value={theme} onChange={e => setTheme(e.target.value)}><option value="system">Same as device</option><option value="light">Light</option><option value="dark">Dark</option></select></Field>
        <Field label="Waist unit"><select value={p.waist_unit || 'cm'} onChange={e => set('waist_unit')(e.target.value)}><option value="cm">cm</option><option value="in">inches</option></select></Field></div>
    </Card>
    <Card title="Your data">
      <p className="hint">Backup files are not locked with a password. Keep them somewhere private.</p>
      <button className="btn yellow" onClick={backup}>Download full backup (JSON)</button>
      <div className="row"><Field label="Table for CSV"><select value={table} onChange={e => setTable(e.target.value)}>{TABLES.map(t => <option key={t}>{t}</option>)}</select></Field><button className="btn" onClick={() => download(`${table}-${today()}.csv`, '\ufeff' + csv(getState().data[table]), 'text/csv')}>Export CSV</button></div>
      <Field label="Restore from a backup file"><input type="file" accept="application/json,.json" onChange={restore} /></Field>
    </Card>
    <Card title="Security">
      <form className="row" onSubmit={changePin}><Field label="Current PIN">{pin('old')}</Field><Field label="New PIN">{pin('next')}</Field><button className="btn">Change PIN</button></form>
      <button className="btn dark" onClick={onLock}>Lock now 🔒</button> <button className="btn" onClick={onSignOut}>Sign out</button>
    </Card>
    <Card title="Delete everything" color="tint-pink">
      <p>This removes all records from the cloud. It cannot be undone. Download a backup first.</p>
      <form className="row" onSubmit={wipe}><Field label="Type DELETE"><input value={sure} onChange={e => setSure(e.target.value)} /></Field><Field label="Your PIN">{pin('del')}</Field><button className="btn danger">Delete all data</button></form>
    </Card>
  </>
}
