import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { RenovationSummary } from '@/types'

// Estado de renovaciones (sólo documentos que vencen) para la barra de progreso.
export function useRenovationSummary() {
  return useQuery({
    queryKey: ['expirations', 'summary'],
    queryFn: async () => {
      const r = await api.get<RenovationSummary>('/expirations/summary')
      return r.data
    },
  })
}
