import { useState } from 'react'
// Small SVG chart: tap or hover a point to read it. Gaps stay gaps.
export function Chart({ title, points, type = 'line', unit = '', color = '#ff7aa8' }) {
  const [at, setAt] = useState(null)
  const vals = points.map(p => p.v).filter(v => v != null)
  const W = 340, H = 170, L = 34, R = 8, T = 10, B = 22
  let lo = type === 'bar' ? 0 : Math.min(...vals), hi = Math.max(...vals)
  if (type === 'line') { const pad = (hi - lo) * 0.15 || 1; lo = Math.floor(lo - pad); hi = Math.ceil(hi + pad) }
  else hi = Math.max(1, Math.ceil(hi * 1.1))
  const step = (W - L - R) / Math.max(1, points.length)
  const x = i => L + step * (i + 0.5), y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1))
  const dots = points.map((p, i) => p.v == null ? null : [x(i), y(p.v), i]).filter(Boolean)
  const sel = at != null && points[at]
  return (
    <figure className="chart card">
      <figcaption><h3>{title}</h3><span>{sel ? `${sel.label}: ${sel.v ?? 'no entry'}${sel.v == null ? '' : unit}` : vals.length ? 'Tap to read' : ''}</span></figcaption>
      {!vals.length ? <p className="empty">Nothing logged here yet.</p> :
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}: ${vals.length} values from ${Math.min(...vals)} to ${Math.max(...vals)}${unit}`} onMouseLeave={() => setAt(null)}>
        {[0, 0.5, 1].map(f => { const v = lo + (hi - lo) * f; return <g key={f}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 5} y={y(v) + 3} textAnchor="end">{Math.round(v * 10) / 10}</text></g> })}
        {type === 'bar' ? dots.map(([px, py, i]) => <rect key={i} x={px - step * 0.36} y={py} width={step * 0.72} height={Math.max(0, H - B - py)} fill={color} stroke="#161616" strokeWidth={step > 8 ? 2 : 0.5} />)
          : <><polyline points={dots.map(d => d[0] + ',' + d[1]).join(' ')} fill="none" stroke={color} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
              {dots.map(([px, py, i]) => <circle key={i} cx={px} cy={py} r={points.length > 40 ? 2 : 4} fill="#fff" stroke="#161616" strokeWidth="1.5" />)}</>}
        {points.map((p, i) => <g key={i}>
          {i % Math.ceil(points.length / 6) === 0 && <text x={x(i)} y={H - 6} textAnchor="middle">{p.label}</text>}
          <rect x={x(i) - step / 2} y={0} width={step} height={H} fill="transparent" onMouseEnter={() => setAt(i)} onClick={() => setAt(i)} />
        </g>)}
      </svg>}
    </figure>
  )
}
