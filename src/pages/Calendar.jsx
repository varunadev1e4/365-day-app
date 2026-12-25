import { useState } from 'react'
import { useStore } from '../lib/store.js'
import * as U from '../lib/util.js'
import { Card, Tabs } from '../ui/kit.jsx'

const LABEL = { full: 'Complete', part: 'Partly filled', empty: 'No entry', today: 'Today', future: 'Coming' }

function Month({ i, logs, big, onPick }) {
  const first = `2027-${U.pad(i + 1)}-01`
  return <Card title={U.fmt(first, { month: 'long' })} className={big ? '' : 'small-month'}>
    <div className="grid7">{['M','T','W','T','F','S','S'].map((d, k) => <i key={k}>{d}</i>)}
      {Array.from({ length: (U.parse(first).getDay() + 6) % 7 }, (_, k) => <i key={'x' + k} />)}
      {U.range(first, U.monthEnd(first)).map(d => { const s = U.dayStatus(logs[d], d)
        return <button key={d} className={`cell ${s} ${d === U.today() ? 'now' : ''}`} onClick={() => onPick(d)} aria-label={`${U.fmt(d)}: ${LABEL[s]}`}>{+d.slice(8)}{big && logs[d] && <small>{logs[d].walk_minutes ? '🚶' : ''}{logs[d].strength_done ? '💪' : ''}{logs[d].meditation_done ? '🧘' : ''}</small>}</button> })}</div>
  </Card>
}

export default function Calendar() {
  const { data } = useStore()
  const t = U.today(), logs = U.logMap(data)
  const [view, setView] = useState('month'), [m, setM] = useState(t.startsWith('2027') ? +t.slice(5, 7) - 1 : 0), [pick, setPick] = useState(null)
  const all = U.range(U.YEAR_START, U.YEAR_END).map(d => U.dayStatus(logs[d], d))
  const log = pick && logs[pick]
  return <>
    <h1>2027 Calendar</h1>
    <Tabs value={view} onChange={setView} items={[['month','Month'],['year','Whole year']]} />
    <div className="legend">{['full','part','empty','future'].map(s => <span key={s}><i className={'cell ' + s} />{LABEL[s]}</span>)}</div>
    <Card color="mint"><dl className="facts"><div><dt>Complete</dt><dd>{U.count(all, s => s === 'full')}</dd></div><div><dt>Partly</dt><dd>{U.count(all, s => s === 'part')}</dd></div><div><dt>Days to come</dt><dd>{U.count(all, s => s === 'future')}</dd></div></dl></Card>
    {pick && <Card title={U.fmt(pick, { weekday: 'long', day: 'numeric', month: 'long' })} color="yellow" right={<button className="link" onClick={() => setPick(null)}>Close</button>}>
      {log ? <p>Mood {U.show(log.mood, '/5')} · Energy {U.show(log.energy, '/5')} · Walk {U.show(log.walk_minutes, ' min')} · Sleep {U.show(log.sleep_hours, ' h')}{log.strength_done ? ' · 💪 Strength' : ''}{log.meditation_done ? ' · 🧘 Meditation' : ''}{log.rest_day ? ' · 😌 Rest day' : ''}</p> : <p>Nothing written for this day.</p>}
      {pick <= t ? <a className="btn dark" href={'#/daily/' + pick}>Open day record →</a> : <p className="hint">This day has not arrived yet.</p>}
    </Card>}
    {view === 'month' ? <>
      <div className="monthnav"><button className="btn" disabled={m === 0} onClick={() => setM(m - 1)}>← Prev</button><select value={m} onChange={e => setM(+e.target.value)} aria-label="Month">{Array.from({ length: 12 }, (_, i) => <option key={i} value={i}>{U.fmt(`2027-${U.pad(i + 1)}-01`, { month: 'long' })}</option>)}</select><button className="btn" disabled={m === 11} onClick={() => setM(m + 1)}>Next →</button></div>
      <Month i={m} logs={logs} big onPick={setPick} />
    </> : <div className="year">{Array.from({ length: 12 }, (_, i) => <Month key={i} i={i} logs={logs} onPick={d => { setPick(d); scrollTo(0, 0) }} />)}</div>}
  </>
}
