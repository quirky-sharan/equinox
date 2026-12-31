import LINES from '../../../backend/help_lines.json'
import ZONES from './timezones.json'

/** Where this device is, from its time zone: instant, needs no request and no permission. '' when it can't tell. */
export function countryHere(zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  return Object.keys(ZONES).find((code) => ZONES[code].split(' ').includes(zone)) || ''
}

/** Same rules as help_lines() in backend/countries.py; both read backend/help_lines.json. */
export function helpFor(country) {
  const [name, number] = LINES.crisis[country] || [null, null]
  return {
    emergency: LINES.emergency[country] || '112',
    emergency_known: country in LINES.emergency || LINES.eu.includes(country),
    crisis_name: name, crisis_number: number, crisis_directory: 'https://findahelpline.com',
  }
}
