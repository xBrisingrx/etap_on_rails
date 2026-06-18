import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, AuditEvent } from '@/types'

interface ListParams {
  action_type?: string
  type?: string
  page?: number
  per_page?: number
}

export function useEvents(params: ListParams) {
  return useQuery({
    queryKey: ['events', params],
    queryFn: async () => {
      const r = await api.get<Paginated<AuditEvent>>('/events', { params })
      return r.data
    },
  })
}
