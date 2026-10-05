import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ExpiredNews } from '@/types'

// Novedades del inicio de sesión: personas/vehículos con más de un documento vencido.
export function useExpiredNews(enabled: boolean) {
  return useQuery({
    queryKey: ['expirations', 'news'],
    queryFn: async () => {
      const r = await api.get<ExpiredNews>('/expirations/news')
      return r.data
    },
    enabled,
  })
}
