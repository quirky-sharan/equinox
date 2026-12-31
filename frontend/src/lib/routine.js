import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'

const pad = (n) => String(n).padStart(2, '0')
/** A calendar date as this device sees it, e.g. "2026-12-26". Never through UTC: it may be tomorrow there already. */
export const dateOf = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const local = (date) => new Date(...date.split('-').map((n, i) => n - (i === 1)))
export const longDate = (date) => local(date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
export const clock = (time) => new Date(2000, 0, 1, ...time.split(':').map(Number)).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

export const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const daysText = (days) => (days.length ? days.map((d) => WEEK[d]).join(', ') : 'Every day')

export const isDue = (r, date) =>
  date >= r.starts_on && (!r.ends_on || date <= r.ends_on) && (!r.days.length || r.days.includes((local(date).getDay() + 6) % 7))

/** Every dose for one day, in order: taken, due (its time has come) or later. */
export function dosesOn(reminders, date, now = new Date()) {
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  const past = date < dateOf(now)
  return reminders.filter((r) => isDue(r, date))
    .flatMap((r) => r.times.map((at) => ({
      key: `${r.id} ${at}`, id: r.id, medicine: r.medicine, note: r.note, date, time: at,
      state: r.taken.includes(`${date} ${at}`) ? 'taken' : past || (date === dateOf(now) && at <= time) ? 'due' : 'later',
    })))
    .sort((a, b) => a.time.localeCompare(b.time) || a.medicine.localeCompare(b.medicine))
}

/** A list kept on the server, where every change answers with the whole new list. */
function useList(key, path) {
  const client = useQueryClient()
  const list = useQuery({ queryKey: [key], queryFn: () => api(path) })
  const change = useMutation({
    mutationFn: ({ to = '', method = 'POST', body }) => api(`${path}${to}`, { method, body }),
    onSuccess: (data) => client.setQueryData([key], data),
  })
  return { ...list, change }
}
export const useReminders = () => useList('reminders', '/reminders')
export const useVisits = () => useList('visits', '/visits')
export const useFamily = () => useList('family', '/family')

export const upcoming = (visits, today = dateOf()) => visits.filter((v) => v.status === 'planned' && v.date >= today)
  .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
