/**
 * Calendar files (.ics) and Google Calendar links. Alarms then ring from the phone's own calendar, even with Pulse
 * closed. Times carry no time zone on purpose: 8 in the morning stays 8 in the morning when someone travels.
 */
const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
const pad = (n) => String(n).padStart(2, '0')
const parse = (date, time = '00:00') => new Date(...date.split('-').map((n, i) => n - (i === 1)), ...time.split(':').map(Number))
const stamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`
const later = (d, minutes) => new Date(d.getTime() + minutes * 60_000)
const text = (value) => value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')

/** Lines longer than 75 bytes must be folded, without cutting a letter in half. */
function fold(line) {
  const bytes = new TextEncoder()
  let out = ''
  let size = 0
  for (const letter of line) {
    const width = bytes.encode(letter).length
    if (size + width > 73) { out += '\r\n '; size = 1 }
    out += letter
    size += width
  }
  return out
}

/** The first day on or after starts_on that is one of the chosen weekdays. */
export function firstDay({ starts_on, days }) {
  const day = parse(starts_on)
  while (days.length && !days.includes((day.getDay() + 6) % 7)) day.setDate(day.getDate() + 1)
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

export function repeats({ days, ends_on }) {
  const rule = days.length ? `FREQ=WEEKLY;BYDAY=${days.map((d) => DAYS[d]).join(',')}` : 'FREQ=DAILY'
  return ends_on ? `${rule};UNTIL=${stamp(parse(ends_on, '23:59'))}` : rule
}

function calendar(events) {
  const now = `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pulse//Pulse//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const { id, start, minutes, title, note, place, rule, alarm = 0 } of events) {
    lines.push('BEGIN:VEVENT', `UID:${id}@pulse`, `DTSTAMP:${now}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(later(start, minutes))}`,
      `SUMMARY:${text(title)}`, ...(note ? [`DESCRIPTION:${text(note)}`] : []), ...(place ? [`LOCATION:${text(place)}`] : []),
      ...(rule ? [`RRULE:${rule}`] : []), 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(title)}`, `TRIGGER:${alarm ? `-PT${alarm}M` : 'PT0M'}`, 'END:VALARM', 'END:VEVENT')
  }
  return `${[...lines, 'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`
}

const google = ({ start, minutes, title, note, place, rule }) => `https://calendar.google.com/calendar/render?${new URLSearchParams({
  action: 'TEMPLATE', text: title, dates: `${stamp(start)}/${stamp(later(start, minutes))}`,
  ...(note && { details: note }), ...(place && { location: place }), ...(rule && { recur: `RRULE:${rule}` }),
})}`

const doses = (r) => r.times.map((time) => ({
  id: `${r.id}-${time.replace(':', '')}`, start: parse(firstDay(r), time), minutes: 5, title: `Take ${r.medicine}`, note: r.note, rule: repeats(r),
}))
const visit = (v) => ({
  id: v.id, start: parse(v.date, v.time || '09:00'), minutes: 30, title: `${v.doctor}${v.specialty ? ` (${v.specialty})` : ''}`,
  note: [v.note, v.phone && `Phone: ${v.phone}`].filter(Boolean).join('\n'), place: v.address, alarm: 120,
})

export const remindersFile = (reminders) => calendar(reminders.flatMap(doses))
export const visitFile = (v) => calendar([visit(v)])
/** One link per time of day: Google Calendar links hold a single event. */
export const reminderLinks = (r) => doses(r).map((event, i) => ({ time: r.times[i], url: google(event) }))
export const visitLink = (v) => google(visit(v))

/** Phones open the file in their calendar app; computers save it. */
export function openCalendar(content, name) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: url, download: `${name}.ics` }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
