import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, VehicleBrand } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  page?: number
  per_page?: number
}

export function useVehicleBrands(params: ListParams) {
  return useQuery({
    queryKey: ['vehicle_brands', params],
    queryFn: async () => {
      const r = await api.get<Paginated<VehicleBrand>>('/vehicle_brands', { params })
      return r.data
    },
  })
}

export function useVehicleBrand(id: number | null) {
  return useQuery({
    queryKey: ['vehicle_brand', id],
    queryFn: async () => {
      const r = await api.get<{ data: VehicleBrand }>(`/vehicle_brands/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Lista liviana de marcas activas para usar en selects (ej: alta de modelo).
export function useVehicleBrandOptions() {
  return useQuery({
    queryKey: ['vehicle_brand-options'],
    queryFn: async () => {
      const r = await api.get<Paginated<VehicleBrand>>('/vehicle_brands', { params: { per_page: 1000, active: 'true' } })
      return r.data.data
    },
    staleTime: 60_000,
  })
}

export function useSaveVehicleBrand() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; vehicle_brand: Partial<VehicleBrand> }) => {
      if (input.id) {
        const r = await api.patch<{ data: VehicleBrand }>(`/vehicle_brands/${input.id}`, { vehicle_brand: input.vehicle_brand })
        return r.data.data
      }
      const r = await api.post<{ data: VehicleBrand }>('/vehicle_brands', { vehicle_brand: input.vehicle_brand })
      return r.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vehicle_brands'] })
      qc.invalidateQueries({ queryKey: ['vehicle_brand-options'] })
    },
  })
}

export function useDisableVehicleBrand() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/vehicle_brands/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vehicle_brands'] }),
  })
}

export function useEnableVehicleBrand() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/vehicle_brands/${id}/enable`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vehicle_brands'] }),
  })
}
