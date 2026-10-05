import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ResourcesSummary } from '@/types'

export function useResourcesSummary() {
  return useQuery({
    queryKey: ['expirations', 'resources'],
    queryFn: async () => {
      const r = await api.get<ResourcesSummary>('/expirations/resources')
      return r.data
    },
  })
}
