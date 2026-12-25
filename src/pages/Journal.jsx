import { useState } from 'react'
import { useStore, save, remove, saveLog } from '../lib/store.js'
import * as U from '../lib/util.js'
import { Card, Field, Empty } from '../ui/kit.jsx'

export const CATS = ['Thoughts','Emotions','Gratitude','Personal reflections','Challenges','Achievements']

export function JournalForm({ date, entry, onDone }) {
  const [f, setF] = useState({ log_date: entry?.log_date || date, category: entry?.category || 'Thoughts', body: entry?.body || '', tags: (entry?.tags || []).join(', ') })
  const up = k => e => setF({ ...f, [k]: e.target.value })
  const submit = e => {
    e.preventDefault()
    if (!f.body.trim()) return
    save('journal_entries', { ...entry, log_date: f.log_date, category: f.category, body: f.body.trim(), tags: [...new Set(f.tags.split(',').map(s => s.trim()).filter(Boolean))] })
    saveLog(f.log_date, { journal_done: true })
    setF({ ...f, body: '', tags: '' }); onDone?.()
  }
  return <form onSubmit={submit} className="stack">
    <textarea rows={4} value={f.body} onChange={up('body')} placeholder="Write freely. Only you can read this." aria-label="Journal entry" />
    <div className="row">
      <Field label="Category"><select value={f.category} onChange={up('category')}>{CATS.map(c => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Tags (comma separated)"><input value={f.tags} onChange={up('tags')} /></Field>
      <Field label="Date"><input type="date" value={f.log_date} max={U.today()} onChange={up('log_date')} required /></Field>
    </div>
    <button className="btn pink">{entry ? 'Save changes' : 'Add entry'}</button>
  </form>
}

export function Entry({ j }) {
  const [edit, setEdit] = useState(false)
  if (edit) return <div className="mini"><JournalForm entry={j} onDone={() => setEdit(false)} /><button className="link" onClick={() => setEdit(false)}>Cancel</button></div>
  return <article className="mini">
    <header><span className="pill">{j.category}</span> <time>{U.fmt(j.log_date, { day: 'numeric', month: 'short', year: 'numeric' })}</time></header>
    <p className="body">{j.body}</p>
    <footer>{j.tags?.map(t => <span key={t} className="tag">#{t}</span>)}
      <button className="link" onClick={() => setEdit(true)}>Edit</button>
      <button className="link" onClick={() => confirm('Delete this entry?') && remove('journal_entries', j)}>Delete</button></footer>
  </article>
}

export default function Journal() {
  const { data } = useStore()
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState(''), [n, setN] = useState(30)
  const list = data.journal_entries.filter(j => (!cat || j.category === cat) && (!from || j.log_date >= from) && (!to || j.log_date <= to)
    && (j.body + ' ' + (j.tags || []).join(' ')).toLowerCase().includes(q.toLowerCase().replace(/^#/, '')))
    .sort((a, b) => b.log_date.localeCompare(a.log_date))
  return <>
    <h1>Journal</h1>
    <Card title="New entry" color="tint-pink"><JournalForm date={U.today()} /></Card>
    <Card title="History" right={<span className="pill">{list.length}</span>}>
      <div className="row">
        <Field label="Search words or tags"><input value={q} onChange={e => setQ(e.target.value)} /></Field>
        <Field label="Category"><select value={cat} onChange={e => setCat(e.target.value)}><option value="">All</option>{CATS.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="From"><input type="date" value={from} onChange={e => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" value={to} onChange={e => setTo(e.target.value)} /></Field>
      </div>
      {list.slice(0, n).map(j => <Entry key={j.id} j={j} />)}
      {!list.length && <Empty>No entries here yet.</Empty>}
      {list.length > n && <button className="btn" onClick={() => setN(n + 30)}>Show more</button>}
    </Card>
  </>
}
