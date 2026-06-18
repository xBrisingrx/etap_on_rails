import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, Company } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  d_type?: string // 'people' | 'vehicles'
  page?: number
  per_page?: number
}

export function useCompanies(params: ListParams) {
  return useQuery({
    queryKey: ['companies', params],
    queryFn: async () => {
      const r = await api.get<Paginated<Company>>('/companies', { params })
      return r.data
    },
  })
}

export function useCompany(id: number | null) {
  return useQuery({
    queryKey: ['company', id],
    queryFn: async () => {
      const r = await api.get<{ data: Company }>(`/companies/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Lista liviana de empresas activas para usar en selects (ej: alta de persona).
export function useCompanyOptions(dType?: string) {
  return useQuery({
    queryKey: ['company-options', dType],
    queryFn: async () => {
      const r = await api.get<Paginated<Company>>('/companies', {
        params: { per_page: 1000, active: 'true', d_type: dType },
      })
      return r.data.data
    },
    staleTime: 60_000,
  })
}

export function useSaveCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; company: Partial<Company> }) => {
      if (input.id) {
        const r = await api.patch<{ data: Company }>(`/companies/${input.id}`, { company: input.company })
        return r.data.data
      }
      const r = await api.post<{ data: Company }>('/companies', { company: input.company })
      return r.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['company-options'] })
    },
  })
}

export function useDisableCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/companies/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['companies'] }),
  })
}

export function useEnableCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/companies/${id}/enable`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['companies'] }),
  })
}
