import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test, vi } from 'vitest'
import { firstDay, reminderLinks, remindersFile, visitFile } from './calendar'
import { properName } from './format'
import { countryHere, helpFor } from './help'
import { pendingHuman, proveHuman } from './human'
import { profileLines } from './profile'
import { dateOf, dosesOn, isDue, upcoming } from './routine'

const pill = { id: 'r1', medicine: 'Vitamin D; 60,000 IU', note: 'after food', times: ['08:00', '20:00'], days: [], starts_on: '2026-12-26', ends_on: null, taken: [] }

test('the emergency number is known at once, from the time zone', () => {
  expect([countryHere('Asia/Kolkata'), countryHere('Asia/Calcutta'), countryHere('America/New_York'), countryHere('Europe/London'), countryHere('Nowhere/Land')])
    .toEqual(['IN', 'IN', 'US', 'GB', ''])
  expect(helpFor('US').emergency).toBe('911')
  expect(helpFor('FR')).toMatchObject({ emergency: '112', emergency_known: true })
  expect(helpFor('')).toMatchObject({ emergency: '112', emergency_known: false, crisis_number: null })
})

const python = ['../.venv/Scripts/python.exe', '../.venv/bin/python'].map((path) => resolve(path)).find(existsSync)
test.skipIf(!python)('the website and the server give the same help lines', () => {
  const codes = ['IN', 'US', 'GB', 'DE', 'JP', 'ZZ']
  const server = JSON.parse(execFileSync(python, ['-X', 'utf8', '-c', `import json; from backend.countries import help_lines; print(json.dumps([help_lines(c) for c in ${JSON.stringify(codes)}]))`], { cwd: '..', encoding: 'utf8' }))
  expect(codes.map(helpFor)).toEqual(server)
})

test('names typed in small letters are tidied, others are left alone', () => {
  expect(['sharan soni', ' mary-jane o’neil ', 'McDonald', 'आशा', '', undefined].map(properName)).toEqual(['Sharan Soni', 'Mary-Jane O’Neil', 'McDonald', 'आशा', '', ''])
})

test('doses fall on the right days and show how the day is going', () => {
  const noon = new Date(2026, 11, 26, 12, 0) // a Saturday
  expect(dateOf(noon)).toBe('2026-12-26')
  expect(dosesOn([pill], '2026-12-26', noon).map((d) => d.state)).toEqual(['due', 'later'])
  expect(dosesOn([{ ...pill, taken: ['2026-12-26 08:00'] }], '2026-12-26', noon)[0].state).toBe('taken')
  expect(isDue(pill, '2026-12-25')).toBe(false)
  expect(isDue({ ...pill, ends_on: '2026-12-27' }, '2026-12-28')).toBe(false)
  expect([isDue({ ...pill, days: [5] }, '2026-12-26'), isDue({ ...pill, days: [0] }, '2026-12-26')]).toEqual([true, false])
})

test('calendar alarms repeat as asked, at the same clock time', () => {
  const lines = remindersFile([{ ...pill, days: [0, 3], ends_on: '2027-01-31' }]).split('\r\n')
  expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(2)
  expect(lines).toContain('DTSTART:20261228T080000') // the first Monday or Thursday, no time zone
  expect(lines).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20270131T235900')
  expect(lines).toContain('SUMMARY:Take Vitamin D\\; 60\\,000 IU')
  expect(lines.filter((l) => l === 'TRIGGER:PT0M')).toHaveLength(2)
  expect(firstDay({ starts_on: '2026-12-31', days: [2] })).toBe('2027-01-06')
  const link = new URL(reminderLinks(pill)[1].url)
  expect(link.searchParams.get('dates')).toBe('20261226T200000/20261226T200500')
  expect(link.searchParams.get('recur')).toBe('RRULE:FREQ=DAILY')
})

test('long and non-English calendar lines are folded safely', () => {
  const file = remindersFile([{ ...pill, note: 'खाने के बाद एक गोली लें और पानी पिएं। '.repeat(4) }])
  expect(file.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
  expect(file.replace(/\r\n /g, '')).toContain('खाने के बाद एक गोली')
})

const visit = { id: 'v1', doctor: 'Dr Mehta', specialty: 'Cardiologist', phone: '1', address: 'Ring Road, Ahmedabad', date: '2027-01-04', time: '10:30', note: '', status: 'planned' }
test('appointments ring two hours ahead and are listed soonest first', () => {
  expect(visitFile(visit)).toContain('TRIGGER:-PT120M')
  const sooner = { ...visit, id: 'v2', date: '2026-12-30' }
  expect(upcoming([visit, sooner, { ...visit, status: 'done' }, { ...visit, date: '2026-01-01' }], '2026-12-26').map((v) => v.id)).toEqual(['v2', 'v1'])
})

test('the doctor sees plain words, not codes', () => {
  expect(profileLines({ sex: 'undisclosed', blood_group: 'unknown', allergies: 'None', height_cm: null }))
    .toEqual([['Sex', 'Prefers not to say'], ['Blood group', 'Not known'], ['Allergies', 'None']])
})

test('requests that need the bot check share one, and can be called off', async () => {
  vi.stubGlobal('navigator', { onLine: true })
  const first = proveHuman('site')
  expect(proveHuman('site')).toBe(first)
  pendingHuman().done()
  await first
  expect(pendingHuman()).toBe(null)
  const second = proveHuman('site')
  pendingHuman().cancel()
  await expect(second).rejects.toMatchObject({ status: 403 })
})
