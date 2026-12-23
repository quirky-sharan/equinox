import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { UPDATED } from '../legal/content'
import { COUNTRIES } from './countries'
import { distance, tel } from './format'
import { safeNext } from './store'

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
