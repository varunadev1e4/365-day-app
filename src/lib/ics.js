// Builds a calendar file (.ics): one event for each planned day, with a reminder.
const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const bytes = c => new TextEncoder().encode(c).length
function fold(line) {                       // calendar files allow 75 bytes per line
  let out = '', n = 0
  for (const c of line) { if (n + bytes(c) > 74) { out += '\r\n '; n = 1 } out += c; n += bytes(c) }
  return out
}
export function toIcs(tasks, time = '06:30', link = '') {
  const days = {}
  for (const t of [...tasks].sort((a, b) => a.task_date.localeCompare(b.task_date) || a.position - b.position)) (days[t.task_date] ||= []).push(t)
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '')
  const events = Object.entries(days).flatMap(([date, list]) => {
    const d = date.replace(/-/g, ''), rest = list.some(t => t.link === 'rest')
    return ['BEGIN:VEVENT', `UID:my365-${date}@my365`, `DTSTAMP:${stamp}`, `DTSTART:${d}T${time.replace(':', '')}00`, 'DURATION:PT30M',
      `SUMMARY:${rest ? 'My 365: recovery day' : `My 365: ${list.length} tasks`}`,
      `DESCRIPTION:${esc(list.map(t => '- ' + t.title).join('\n') + (link ? `\nTick them here: ${link}#/plans/today/${date}` : ''))}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Today’s plan', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT']
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//My365//Plans//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}
