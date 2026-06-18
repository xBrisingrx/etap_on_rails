import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ExpirationEvent } from '@/types'

export function useExpirations(params: { from: string; to: string; d_type?: string }) {
  return useQuery({
    queryKey: ['expirations', params.from, params.to, params.d_type],
    queryFn: async () => {
      const r = await api.get<{ data: ExpirationEvent[] }>('/expirations', { params })
      return r.data.data
    },
  })
}
