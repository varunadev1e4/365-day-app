import { useEffect, useState } from 'react'

export const Card = ({ title, color = '', children, right, className = '' }) => (
  <section className={`card ${color} ${className}`}>
    {(title || right) && <header className="card-head"><h2>{title}</h2>{right}</header>}
    {children}
  </section>
)
export const Stat = ({ label, value, sub, color }) => (
  <div className={`stat ${color || ''}`}><span>{label}</span><b>{value}</b>{sub && <small>{sub}</small>}</div>
)
export const Bar = ({ value, label, color = 'mint' }) => (
  <div className="meter">
    {label && <div className="meter-label"><span>{label}</span><b>{value == null ? '–' : value + '%'}</b></div>}
    <div className="track"><i className={color} style={{ width: Math.min(100, value || 0) + '%' }} /></div>
  </div>
)
export const Field = ({ label, children }) => <label className="field"><span>{label}</span>{children}</label>

// Saves when you leave the box (or press Enter), so typing stays smooth.
export function Input({ value, onSave, type = 'text', area, ...rest }) {
  const [v, setV] = useState(value ?? '')
  useEffect(() => setV(value ?? ''), [value])
  const commit = () => {
    let out = v === '' ? null : type === 'number' ? Number(v) : v
    if (type === 'number' && out != null) {
      if (rest.min != null) out = Math.max(Number(rest.min), out)
      if (rest.max != null) out = Math.min(Number(rest.max), out)
      if (rest.step == null) out = Math.round(out)
    }
    if (out !== (value ?? null)) onSave(out)
  }
  const p = { value: v, onChange: e => setV(e.target.value), onBlur: commit, ...rest }
  return area ? <textarea rows={3} {...p} />
    : <input type={type} inputMode={type === 'number' ? 'decimal' : undefined} onKeyDown={e => e.key === 'Enter' && commit()} {...p} />
}
export const Num = p => <Input type="number" min="0" {...p} />

export const Check = ({ label, checked, onChange }) => (
  <button type="button" className={`check ${checked ? 'on' : ''}`} aria-pressed={!!checked} onClick={() => onChange(!checked)}>
    <span className="box">{checked ? '✓' : ''}</span>{label}
  </button>
)
export const Scale = ({ label, value, onChange, faces }) => (
  <div className="field" role="group" aria-label={label}>
    <span>{label}</span>
    <div className="scale">{[1,2,3,4,5].map(n => (
      <button type="button" key={n} aria-pressed={value === n} className={value === n ? `on s${n}` : ''} onClick={() => onChange(value === n ? null : n)}>
        {faces ? faces[n - 1] : n}{faces && <small>{n}</small>}
      </button>))}</div>
  </div>
)
export const Tabs = ({ items, value, onChange }) => (
  <div className="tabs">{items.map(([k, l]) => <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}</div>
)
export const Empty = ({ children }) => <p className="empty">{children}</p>

// Original mascot: a little sprout. It is always friendly, whatever the numbers say.
export const Sprout = ({ size = 96, wink }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="sprout">
    <g stroke="#161616" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M50 30 C48 14 34 8 20 12 C24 28 38 32 50 30Z" fill="#5fdb9a" />
      <path d="M50 30 C52 16 64 8 80 14 C76 28 62 34 50 30Z" fill="#8ee8b8" />
      <path d="M50 30 C82 30 90 56 86 72 C82 90 66 94 50 94 C34 94 18 90 14 72 C10 56 18 30 50 30Z" fill="#ffd93d" />
      <circle cx="37" cy="59" r="4.5" fill="#161616" />
      {wink ? <path d="M58 59 q6 -6 12 0" fill="none" /> : <circle cx="63" cy="59" r="4.5" fill="#161616" />}
      <path d="M39 72 q11 12 22 0" fill="none" />
    </g>
    <ellipse cx="27" cy="70" rx="6" ry="4" fill="#ff7aa8" /><ellipse cx="73" cy="70" rx="6" ry="4" fill="#ff7aa8" />
  </svg>
)
