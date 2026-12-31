import { describe, expect, it, vi } from 'vitest'
import { fullNumber } from './phone'
import { reportParts } from './report'

vi.mock('jspdf', () => ({ jsPDF: class {} }))
const { isPlain, wrap } = await import('./pdf')

const check = {
  created_at: '2026-12-30T10:00:00+00:00',
  messages: [{ role: 'assistant', content: 'What is wrong?' }, { role: 'user', content: 'सिर दर्द' }, { role: 'assistant', content: 'Since when?' }, { role: 'user', content: 'Monday' }],
  report: { answers: [{ key: 'x', question: 'Tried anything?', answer: 'No' }] },
  result: { red_flags: [], possibilities: [{ name: 'Migraine' }, { name: 'Tension headache' }], questions_for_doctor: [], clinician_note: { chief_complaint: 'Headache.', considerations: 'None.' } },
}

describe('the doctor’s report', () => {
  it('keeps every answer word for word and leaves out empty parts', () => {
    const { sections } = reportParts(check, { name: 'asha', profile: {} })
    expect(sections.map((s) => s.label)).toEqual(['Main problem (AI summary)', 'What was asked and answered, word for word', 'Asked afterwards, to complete this report', 'Could be considered (AI suggestion)'])
    expect(sections[1].talk).toEqual([['What is wrong?', 'सिर दर्द'], ['Since when?', 'Monday']])
    expect(sections[2].talk).toEqual([['Tried anything?', 'No']])
  })
  it('knows which text the PDF’s own letters can show', () => {
    expect(isPlain('It’s 38 °C – café “ok”')).toBe(true)
    for (const text of ['सिर दर्द', '頭が痛い', '≥ 38', '₹500']) expect(isPlain(text)).toBe(false)
  })
  it('wraps long words and languages without spaces, and loses nothing', () => {
    const wide = (t) => [...t].length
    expect(wrap('one two three', 7, wide)).toEqual(['one two', 'three'])
    for (const text of ['x'.repeat(25), '頭が痛いです昨日から続いています', 'a ' + 'b'.repeat(12) + ' c']) {
      const lines = wrap(text, 7, wide)
      expect(Math.max(...lines.map(wide))).toBeLessThanOrEqual(7)
      expect(lines.join('').replace(/\s/g, '')).toBe(text.replace(/\s/g, ''))
    }
  })
})

describe('phone numbers', () => {
  it.each([['098765 43210', 'IN', '+919876543210'], ['+1 (555) 010-0100', 'IN', '+15550100100'], ['0044 20 7946 0000', 'IN', '+442079460000'], ['06 1234 5678', 'IT', '+390612345678']])('%s in %s', (typed, country, full) => {
    expect(fullNumber(typed, country)).toBe(full)
  })
})
