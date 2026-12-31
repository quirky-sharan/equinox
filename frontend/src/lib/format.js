export const day = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
export const when = (iso) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
export const distance = (m) => (m == null ? '' : m < 950 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(1)} km`)
export const tel = (number) => `tel:${String(number).replace(/[^\d+]/g, '')}`

/** Names typed or signed up in small letters, the way they are written on paper: "sharan soni" becomes "Sharan Soni". */
export const properName = (name = '') => {
  const clean = name.trim().replace(/\s+/g, ' ')
  return clean === clean.toLowerCase() ? clean.replace(/(^|[\s'’-])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase()) : clean
}

export const URGENCY = {
  self_care: { label: 'Fine to manage at home', short: 'Home care' },
  routine: { label: 'Book a routine visit', short: 'Routine visit' },
  soon: { label: 'See a doctor in 2 to 3 days', short: 'See a doctor soon' },
  urgent: { label: 'Get care today', short: 'Care today' },
  emergency: { label: 'Get emergency help now', short: 'Emergency' },
}
