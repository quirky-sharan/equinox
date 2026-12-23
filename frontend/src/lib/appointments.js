import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export const OPEN = ['calling', 'in_progress', 'processing']

/** Keeps checking while a call is running, on every page and even in a background tab. */
export const useAppointments = (enabled = true) => useQuery({
  queryKey: ['appointments'],
  queryFn: () => api('/appointments'),
  enabled,
  refetchInterval: (query) => (query.state.data?.some((a) => OPEN.includes(a.status)) ? 4000 : false),
  refetchIntervalInBackground: true,
})
