import { day, properName } from './format'
import { profileLines } from './profile'

/**
 * Everything in the doctor's report, in order. The page on screen and the PDF both draw this, so they can't drift apart.
 * Answers are word for word on purpose: a doctor should read what was said, not an AI's retelling of it.
 */
export function reportParts({ created_at, messages, report, result }, person) {
  const note = result.clinician_note
  return {
    name: properName(person.name),
    born: person.birth_year,
    date: day(created_at),
    details: profileLines(person.profile),
    sections: [
      { label: 'Main problem (AI summary)', text: note.chief_complaint },
      { label: 'Warning signs detected', text: result.red_flags?.join('; '), strong: true },
      { label: 'What was asked and answered, word for word', talk: messages.flatMap((line, i) => (line.role === 'user' ? [[messages[i - 1]?.content || '', line.content]] : [])) },
      { label: 'Asked afterwards, to complete this report', talk: (report?.answers || []).map((a) => [a.question, a.answer]) },
      { label: 'Could be considered (AI suggestion)', text: `${result.possibilities.map((p) => p.name).join('; ')}. ${note.considerations}` },
      { label: 'My questions', list: result.questions_for_doctor },
    ].filter((s) => s.text || s.talk?.length || s.list?.length),
  }
}
