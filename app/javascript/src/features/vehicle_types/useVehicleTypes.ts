import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, VehicleType } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  page?: number
  per_page?: number
}

export function useVehicleTypes(params: ListParams) {
  return useQuery({
    queryKey: ['vehicle_types', params],
    queryFn: async () => {
      const r = await api.get<Paginated<VehicleType>>('/vehicle_types', { params })
      return r.data
    },
  })
}

export function useVehicleType(id: number | null) {
  return useQuery({
    queryKey: ['vehicle_type', id],
    queryFn: async () => {
      const r = await api.get<{ data: VehicleType }>(`/vehicle_types/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Lista liviana de tipos de vehículo activos para usar en selects.
export function useVehicleTypeOptions() {
  return useQuery({
    queryKey: ['vehicle_type-options'],
    queryFn: async () => {
      const r = await api.get<Paginated<VehicleType>>('/vehicle_types', { params: { per_page: 1000, active: 'true' } })
      return r.data.data
    },
    staleTime: 60_000,
  })
}

export function useSaveVehicleType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; vehicle_type: Partial<VehicleType> }) => {
      if (input.id) {
        const r = await api.patch<{ data: VehicleType }>(`/vehicle_types/${input.id}`, { vehicle_type: input.vehicle_type })
        return r.data.data
      }
      const r = await api.post<{ data: VehicleType }>('/vehicle_types', { vehicle_type: input.vehicle_type })
      return r.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vehicle_types'] })
      qc.invalidateQueries({ queryKey: ['vehicle_type-options'] })
    },
  })
}

export function useDisableVehicleType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/vehicle_types/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vehicle_types'] }),
  })
}

export function useEnableVehicleType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/vehicle_types/${id}/enable`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vehicle_types'] }),
  })
}
