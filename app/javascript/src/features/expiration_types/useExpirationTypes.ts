import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, ExpirationType } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  page?: number
  per_page?: number
}

export function useExpirationTypes(params: ListParams) {
  return useQuery({
    queryKey: ['expiration_types', params],
    queryFn: async () => {
      const r = await api.get<Paginated<ExpirationType>>('/expiration_types', { params })
      return r.data
    },
  })
}

export function useExpirationType(id: number | null) {
  return useQuery({
    queryKey: ['expiration_type', id],
    queryFn: async () => {
      const r = await api.get<{ data: ExpirationType }>(`/expiration_types/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Lista liviana de tipos de vencimiento activos para usar en selects.
export function useExpirationTypeOptions() {
  return useQuery({
    queryKey: ['expiration_type-options'],
    queryFn: async () => {
      const r = await api.get<Paginated<ExpirationType>>('/expiration_types', { params: { per_page: 1000, active: 'true' } })
      return r.data.data
    },
    staleTime: 60_000,
  })
}

export function useSaveExpirationType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; expiration_type: Partial<ExpirationType> }) => {
      if (input.id) {
        const r = await api.patch<{ data: ExpirationType }>(`/expiration_types/${input.id}`, { expiration_type: input.expiration_type })
        return r.data.data
      }
      const r = await api.post<{ data: ExpirationType }>('/expiration_types', { expiration_type: input.expiration_type })
      return r.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['expiration_types'] })
      qc.invalidateQueries({ queryKey: ['expiration_type-options'] })
    },
  })
}

export function useDisableExpirationType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/expiration_types/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['expiration_types'] }),
  })
}

export function useEnableExpirationType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/expiration_types/${id}/enable`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['expiration_types'] }),
  })
}
