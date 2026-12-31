// Draws the doctor's report as a real PDF on the person's own device: nothing is uploaded to make it.
// Loaded only when someone downloads a report.
import { jsPDF } from 'jspdf'
import { reportParts } from './report'

const WIDTH = 595.28, HEIGHT = 841.89, SIDE = 50, TOP = 54, BOTTOM = 62
const INK = '#20232d', SOFT = '#666460', LINE = '#ddd6c8', FAINT = '#f7f5ef'
const FONT = "'Instrument Sans Variable', 'Segoe UI', system-ui, 'Noto Sans', 'Noto Sans Devanagari', sans-serif"
// PDF's built-in letters cover Western European languages only. Everything else is drawn by the browser, which knows them all.
export const isPlain = (text) => /^[\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac\u2122]*$/.test(text)
const isRightToLeft = (text) => /^[^\p{L}]*[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/u.test(text)
const letters = (word) => (Intl.Segmenter ? [...new Intl.Segmenter().segment(word)].map((s) => s.segment) : [...word])

/** Breaks text into lines no wider than width. measure() says how wide a piece is. */
export function wrap(text, width, measure) {
  const lines = []
  let line = ''
  const add = (piece) => {
    if (measure((line + piece).trimEnd()) <= width) line += piece
    else {
      if (line.trim()) lines.push(line.trimEnd())
      line = piece.trimStart()
    }
  }
  for (const piece of text.split(/(?<=\s)/)) {
    if (measure(piece.trimEnd()) <= width) add(piece)
    else letters(piece).forEach(add) // a very long word, or a language written without spaces
  }
  if (line.trim()) lines.push(line.trimEnd())
  return lines
}

export function buildReport(assessment, person) {
  const report = reportParts(assessment, person)
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  let y = TOP

  /** Pulse's mark and name, very light, behind everything else on the page. */
  const watermark = () => {
    const size = 190, x = (WIDTH - size) / 2, top = HEIGHT / 2 - 170, unit = size / 32
    doc.setFillColor(FAINT)
    doc.roundedRect(x, top, size, size, 10 * unit, 10 * unit, 'F')
    doc.setDrawColor('#ffffff').setLineWidth(3 * unit).setLineCap('round')
    doc.lines([[3.2, 0, 3.6, -7, 6.4, -7], [2.8, 0, 3.4, 11, 6.4, 11], [3, 0, 3, -4, 7.2, -4]], x + 6 * unit, top + 17.5 * unit, [unit, unit], 'S')
    doc.setFont('helvetica', 'bold').setFontSize(92).setTextColor(FAINT)
    doc.text('Pulse', WIDTH / 2, top + size + 92, { align: 'center' })
  }
  const newPage = () => { doc.addPage(); watermark(); y = TOP }
  const room = (height) => { if (y + height > HEIGHT - BOTTOM) newPage() }

  const write = (text, { size = 10.5, bold = false, color = INK, after = 0, indent = 0, keep = 0 } = {}) => {
    const width = WIDTH - 2 * SIDE - indent, x = SIDE + indent, height = size * 1.45
    const paragraphs = String(text ?? '').split(/\r?\n/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean)
    room(height + keep)
    for (const paragraph of paragraphs) {
      const plain = isPlain(paragraph)
      const face = `${bold ? 650 : 400} ${size}px ${FONT}`
      doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size)
      ctx.font = face
      for (const line of wrap(paragraph, width, plain ? (t) => doc.getTextWidth(t) : (t) => ctx.measureText(t).width)) {
        room(height)
        if (plain) {
          doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color)
          doc.text(line, x, y + size)
        } else {
          const sharp = 3, rightToLeft = isRightToLeft(paragraph)
          const wide = rightToLeft ? width : Math.min(width, Math.ceil(ctx.measureText(line).width) + 2)
          canvas.width = Math.ceil(wide * sharp)
          canvas.height = Math.ceil(height * 1.25 * sharp) // some scripts reach well below the line
          ctx.scale(sharp, sharp)
          ctx.font = face
          ctx.fillStyle = color
          ctx.direction = rightToLeft ? 'rtl' : 'ltr'
          ctx.textAlign = rightToLeft ? 'right' : 'left'
          ctx.fillText(line, rightToLeft ? wide : 0, size)
          doc.addImage(canvas.toDataURL('image/png'), 'PNG', x, y, wide, height * 1.25, undefined, 'FAST')
          ctx.font = face
        }
        y += height
      }
    }
    y += after
  }
  const rule = () => { doc.setDrawColor(LINE).setLineWidth(0.8).line(SIDE, y, WIDTH - SIDE, y); y += 14 }

  watermark()
  write('Notes for my doctor', { size: 22, bold: true, after: 2 })
  write(`${report.date}. Prepared with Pulse, an AI tool. Not a diagnosis.`, { size: 9.5, color: SOFT, after: 8 })
  rule()
  write(report.name + (report.born ? `, born ${report.born}` : ''), { size: 13, bold: true, after: 4 })
  for (const [label, value] of report.details) write(`${label}: ${value}`, { size: 10 })
  if (!report.details.length) write('No health details added.', { size: 10, color: SOFT })
  y += 8

  for (const { label, text, strong, talk, list } of report.sections) {
    y += 8
    write(label, { size: 9.5, bold: true, color: SOFT, after: 3, keep: 40 })
    if (text) write(text, { bold: strong })
    talk?.forEach(([question, answer]) => {
      if (question) write(question, { size: 10, color: SOFT, keep: 18 })
      write(answer, { size: 11, bold: true, after: 7 })
    })
    list?.forEach((item, i) => write(`${i + 1}. ${item}`, { after: 2 }))
  }

  const pages = doc.getNumberOfPages()
  for (let n = 1; n <= pages; n++) {
    doc.setPage(n).setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(SOFT)
    doc.text('Made with Pulse. AI can be wrong: a doctor decides.', SIDE, HEIGHT - 32)
    doc.text(`Page ${n} of ${pages}`, WIDTH - SIDE, HEIGHT - 32, { align: 'right' })
  }
  doc.setProperties({ title: `Notes for my doctor, ${report.date}`, creator: 'Pulse' })
  return doc
}

export async function downloadReport(assessment, person) {
  await document.fonts?.ready
  buildReport(assessment, person).save(`Pulse-report-${assessment.created_at.slice(0, 10)}.pdf`)
}
