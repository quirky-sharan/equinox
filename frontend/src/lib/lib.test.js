import { readFileSync } from 'node:fs'
import { beforeEach, expect, test, vi } from 'vitest'
import { UPDATED } from '../legal/content'
import { COUNTRIES } from './countries'
import { distance, tel } from './format'
import { profileProgress } from './profile'
import { chooseCookies, recall, remember, safeNext } from './store'

const storage = () => {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) }
}
beforeEach(() => { vi.stubGlobal('localStorage', storage()); vi.stubGlobal('sessionStorage', storage()) })

test('preferences outlive the tab only after a yes', () => {
  remember('theme', 'dark')
  expect([recall('theme'), localStorage.getItem('pulse.theme')]).toEqual(['dark', null])
  chooseCookies('all')
  expect(localStorage.getItem('pulse.theme')).toBe('dark')
  chooseCookies('essential')
  expect([recall('theme'), localStorage.getItem('pulse.theme')]).toEqual(['dark', null])
})

test('essentials are kept whatever the choice, and blocked storage is harmless', () => {
  chooseCookies('essential')
  remember('signedIn', '1')
  expect(localStorage.getItem('pulse.signedIn')).toBe('1')
  vi.stubGlobal('localStorage', undefined)
  vi.stubGlobal('sessionStorage', undefined)
  chooseCookies('all')
  expect(recall('theme')).toBe(null)
})

test('the profile reminder goes away once everything is answered', () => {
  expect(profileProgress(undefined)).toEqual({ done: 0, total: 6 })
  const all = { sex: 'female', allergies: 'none', medications: 'none', conditions: 'none', family_history: 'none', habits: 'none' }
  expect(profileProgress(all).done).toBe(6)
})

const next = (value) => safeNext(new URLSearchParams({ next: value }))

test('sign-in only ever returns to a page on this site', () => {
  expect(next('/app/check')).toBe('/app/check')
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '']) {
    expect(next(bad)).toBe('/app')
  }
})

test('phone links keep only what a dialler needs', () => {
  expect(tel('+44 20 7839-5510')).toBe('tel:+442078395510')
})

test('distances read naturally', () => {
  expect([distance(352), distance(949), distance(1499), distance(undefined)]).toEqual(['350 m', '950 m', '1.5 km', ''])
})

test('countries are complete', () => {
  expect(COUNTRIES.length).toBeGreaterThan(190)
  expect(COUNTRIES.every((c) => c.code.length === 2 && c.name !== c.code)).toBe(true)
})

test('the legal text and the version people accept change together', () => {
  const version = readFileSync('../backend/legal.py', 'utf8').match(/LEGAL_VERSION = "(.+)"/)[1]
  expect(new Date(`${UPDATED} UTC`).toISOString().slice(0, 10)).toBe(version)
})
