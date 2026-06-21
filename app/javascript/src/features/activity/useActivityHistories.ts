import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ActivityHistory } from '@/types'

// scope: 'people' | 'vehicles' (coincide con la ruta anidada del backend).
export function useActivityHistories(scope: 'people' | 'vehicles', id: number | null, enabled = true) {
  return useQuery({
    queryKey: ['activity_histories', scope, id],
    queryFn: async () => {
      const r = await api.get<{ data: ActivityHistory[] }>(`/${scope}/${id}/activity_histories`)
      return r.data.data
    },
    enabled: enabled && !!id,
  })
}
