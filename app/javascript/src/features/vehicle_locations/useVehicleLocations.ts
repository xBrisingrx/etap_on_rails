import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, VehicleLocation } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  page?: number
  per_page?: number
}

export function useVehicleLocations(params: ListParams) {
  return useQuery({
    queryKey: ['vehicle_locations', params],
    queryFn: async () => {
      const r = await api.get<Paginated<VehicleLocation>>('/vehicle_locations', { params })
      return r.data
    },
  })
}

export function useVehicleLocation(id: number | null) {
  return useQuery({
    queryKey: ['vehicle_location', id],
    queryFn: async () => {
      const r = await api.get<{ data: VehicleLocation }>(`/vehicle_locations/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Lista liviana de ubicaciones activas para usar en selects (ej: alta de vehículo).
export function useVehicleLocationOptions() {
  return useQuery({
    queryKey: ['vehicle_location-options'],
    queryFn: async () => {
      const r = await api.get<Paginated<VehicleLocation>>('/vehicle_locations', { params: { per_page: 1000, active: 'true' } })
      return r.data.data
    },
    staleTime: 60_000,
  })
}

export function useSaveVehicleLocation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; vehicle_location: Partial<VehicleLocation> }) => {
      if (input.id) {
        const r = await api.patch<{ data: VehicleLocation }>(`/vehicle_locations/${input.id}`, { vehicle_location: input.vehicle_location })
        return r.data.data
      }
      const r = await api.post<{ data: VehicleLocation }>('/vehicle_locations', { vehicle_location: input.vehicle_location })
      return r.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vehicle_locations'] })
      qc.invalidateQueries({ queryKey: ['vehicle_location-options'] })
    },
  })
}

export function useDisableVehicleLocation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/vehicle_locations/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vehicle_locations'] }),
  })
}

export function useEnableVehicleLocation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/vehicle_locations/${id}/enable`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vehicle_locations'] }),
  })
}
