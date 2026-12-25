import { useEffect, useState } from 'react'
import { sb, DEMO } from './lib/supabase.js'
import { start, stop, useStore, flush, clearError } from './lib/store.js'
import { Sprout, Card, Field } from './ui/kit.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Daily from './pages/Daily.jsx'
import History from './pages/History.jsx'
import Habits from './pages/Habits.jsx'
import Calendar from './pages/Calendar.jsx'
import Journal from './pages/Journal.jsx'
import Analytics from './pages/Analytics.jsx'
import Goals from './pages/Goals.jsx'
import Reviews from './pages/Reviews.jsx'
import Settings from './pages/Settings.jsx'
import Plans from './pages/Plans.jsx'

const NAV = [['','🏠','Dashboard',Dashboard],['daily','✏️','Daily',Daily],['plans','🗺️','My Plans',Plans],['habits','✅','Habits',Habits],['history','💪','Workout history',History],['calendar','📅','Calendar',Calendar],
  ['journal','📓','Journal',Journal],['analytics','📈','Analytics',Analytics],['goals','🎯','Goals',Goals],['reviews','🔍','Reviews',Reviews],['settings','⚙️','Settings',Settings]]

const flag = { get: () => { try { return sessionStorage.getItem('open') } catch { return null } }, set: v => { try { v ? sessionStorage.setItem('open', '1') : sessionStorage.removeItem('open') } catch {} } }

function Gate({ children, title }) {
  return <main className="gate"><Sprout size={130} /><Card color="yellow"><h1>{title}</h1>{children}</Card></main>
}

function Login() {
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const submit = async e => { e.preventDefault(); setBusy(true); const { error } = await sb.auth.signInWithPassword({ email, password: pw }); setBusy(false); setErr(error?.message || '') }
  return <Gate title="Sign in"><p>First time on this device only.</p><form className="stack" onSubmit={submit}>
    <Field label="Email"><input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></Field>
    <Field label="Password"><input type="password" required autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></Field>
    <button className="btn dark" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>{err && <p role="alert">{err}</p>}
  </form></Gate>
}

function Pin({ isNew, onOpen, onSignOut }) {
  const [pin, setPin] = useState(''), [again, setAgain] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const box = (v, f, label, auto) => <Field label={label}><input className="pin" type="password" inputMode="numeric" autoComplete="off" autoFocus={auto} maxLength={8} value={v} onChange={e => f(e.target.value.replace(/\D/g, ''))} /></Field>
  const submit = async e => {
    e.preventDefault()
    if (pin.length < 4) return setMsg('Use 4 to 8 digits.')
    if (isNew && pin !== again) return setMsg('The two PINs do not match.')
    setBusy(true)
    const { data, error } = await sb.rpc(isNew ? 'set_first_pin' : 'unlock_app', { p_pin: pin })
    setBusy(false); setPin(''); setAgain('')
    if (error) return setMsg('Cannot reach the server. Try again.')
    if (data === 'ok') return onOpen()
    setMsg(data === 'locked' ? 'Too many wrong tries. Please wait at least 15 minutes.' : data === 'exists' ? 'A PIN already exists. Reload the page.' : 'That PIN is not right.')
  }
  return <Gate title={isNew ? 'Make your PIN' : 'Enter your PIN'}><form className="stack" onSubmit={submit}>
    {box(pin, setPin, isNew ? 'New PIN (4–8 digits, 6 is better)' : 'PIN', true)}{isNew && box(again, setAgain, 'Type it again')}
    <button className="btn dark" disabled={busy}>{busy ? 'Checking…' : 'Open'}</button>{msg && <p role="alert">{msg}</p>}
    <button type="button" className="link" onClick={onSignOut}>Sign out</button></form></Gate>
}

const useHash = () => { const [h, set] = useState(location.hash); useEffect(() => { const f = () => { set(location.hash); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, []); return h.replace(/^#\/?/, '').split('/') }

export default function App() {
  const [session, setSession] = useState(undefined), [gate, setGate] = useState(DEMO ? 'open' : 'check'), [more, setMore] = useState(false)
  const [theme, setThemeState] = useState(() => { try { return localStorage.getItem('theme') || 'system' } catch { return 'system' } })
  const [page, param, sub] = useHash()
  const { ready, status, locked, error } = useStore()
  const uid = session?.user?.id
  const [, setDay] = useState(() => new Date().toDateString())
  useEffect(() => { const f = () => setDay(new Date().toDateString()); const i = setInterval(f, 60000); addEventListener('focus', f); document.addEventListener('visibilitychange', f)
    return () => { clearInterval(i); removeEventListener('focus', f); document.removeEventListener('visibilitychange', f) } }, [])

  const setTheme = v => { setThemeState(v); try { localStorage.setItem('theme', v) } catch {} }
  useEffect(() => { const mq = matchMedia('(prefers-color-scheme: dark)'); const f = () => { document.documentElement.dataset.theme = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme }; f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, [theme])
  useEffect(() => setMore(false), [page])

  useEffect(() => {
    if (!sb) return
    sb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const check = async () => {
    // a new browser session always asks for the PIN again
    if (!flag.get()) await sb.rpc('lock_app')
    const { data, error } = await sb.rpc('pin_status')
    if (error) return setGate('offline')
    setGate(!data.has_pin ? 'new' : data.unlocked ? 'open' : 'pin')
  }
  useEffect(() => { if (uid && sb) { setGate('check'); check() } }, [uid])
  useEffect(() => { if (DEMO || (uid && gate === 'open')) start(uid); return () => { if (!DEMO) stop() } }, [uid, gate === 'open'])

  const lock = async () => { if (DEMO) return alert('PIN lock works in the real app, not the preview.'); await flush(); flag.set(false); await sb.rpc('lock_app'); setGate('pin') }
  const signOut = async () => { if (DEMO) return alert('Sign out works in the real app, not the preview.'); await flush(); try { await sb.rpc('lock_app') } catch {} flag.set(false); await sb.auth.signOut({ scope: 'local' }); setSession(null) }
  useEffect(() => { if (locked) { flag.set(false); setGate('pin') } }, [locked])
  useEffect(() => {
    if (DEMO || gate !== 'open') return
    let last = Date.now()
    const active = () => { if (Date.now() - last > 120000) { if (Date.now() - last > 30 * 60000) lock(); else sb.rpc('touch_session').then(() => {}); last = Date.now() } }
    const ev = ['pointerdown', 'keydown', 'focus']
    ev.forEach(e => addEventListener(e, active))
    return () => ev.forEach(e => removeEventListener(e, active))
  }, [gate])

  if (!DEMO && !sb) return <Gate title="Setup needed"><p>Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then deploy again. See README.</p></Gate>
  if (!DEMO && session === undefined) return <Gate title="Loading…" />
  if (!DEMO && !session) return <Login />
  if (gate === 'check') return <Gate title="Loading…" />
  if (gate === 'offline') return <Gate title="No connection"><button className="btn dark" onClick={check}>Try again</button></Gate>
  if (gate !== 'open') return <Pin isNew={gate === 'new'} onSignOut={signOut} onOpen={() => { flag.set(true); setGate('open') }} />
  if (!ready) return <Gate title="Getting your records…">{error && <p role="alert">{error}</p>}</Gate>

  const current = NAV.find(n => n[0] === page) || NAV[0]
  const Page = current[3]
  const label = { saved: '✓ Saved', saving: '… Saving', offline: '⚡ Offline: will send later', error: '! Retrying' }[status]
  const link = ([path, icon, name]) => <a key={path} href={'#/' + path} className={current[0] === path ? 'on' : ''} aria-current={current[0] === path ? 'page' : undefined}><span>{icon}</span>{name}</a>
  return <div className="shell">
    <nav className="side" aria-label="Main"><div className="logo"><Sprout size={44} /><b>My 365</b></div>{NAV.map(link)}</nav>
    <div className="main">
      <div className="top">{DEMO ? <span className="pill">Preview · made-up data</span> : <span />}<span className={'sync ' + status} role="status">{label}</span></div>
      {error && <div className="card tint-pink" role="alert">{error} <button className="link" onClick={clearError}>OK</button></div>}
      <main><Page key={current[0] + new Date().toDateString()} param={param} sub={sub} theme={theme} setTheme={setTheme} onLock={lock} onSignOut={signOut} /></main>
    </div>
    <nav className="bottom" aria-label="Main mobile">{NAV.slice(0, 4).map(link)}<button onClick={() => setMore(!more)} aria-expanded={more} className={NAV.indexOf(current) > 3 || more ? 'on' : ''}><span>☰</span>More</button></nav>
    {more && <div className="sheet card">{NAV.slice(4).map(link)}</div>}
  </div>
}
