import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, VehicleModel } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  vehicle_brand_id?: number
  page?: number
  per_page?: number
}

export function useVehicleModels(params: ListParams) {
  return useQuery({
    queryKey: ['vehicle_models', params],
    queryFn: async () => {
      const r = await api.get<Paginated<VehicleModel>>('/vehicle_models', { params })
      return r.data
    },
  })
}

export function useVehicleModel(id: number | null) {
  return useQuery({
    queryKey: ['vehicle_model', id],
    queryFn: async () => {
      const r = await api.get<{ data: VehicleModel }>(`/vehicle_models/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Lista liviana de modelos activos para usar en selects.
export function useVehicleModelOptions() {
  return useQuery({
    queryKey: ['vehicle_model-options'],
    queryFn: async () => {
      const r = await api.get<Paginated<VehicleModel>>('/vehicle_models', {
        params: { per_page: 1000, active: 'true' },
      })
      return r.data.data
    },
    staleTime: 60_000,
  })
}

export function useSaveVehicleModel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; vehicle_model: Partial<VehicleModel> & { vehicle_brand_id?: number } }) => {
      if (input.id) {
        const r = await api.patch<{ data: VehicleModel }>(`/vehicle_models/${input.id}`, {
          vehicle_model: input.vehicle_model,
        })
        return r.data.data
      }
      const r = await api.post<{ data: VehicleModel }>('/vehicle_models', { vehicle_model: input.vehicle_model })
      return r.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vehicle_models'] })
      qc.invalidateQueries({ queryKey: ['vehicle_model-options'] })
    },
  })
}

export function useDisableVehicleModel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/vehicle_models/${id}`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vehicle_models'] })
      qc.invalidateQueries({ queryKey: ['vehicle_model-options'] })
    },
  })
}

export function useEnableVehicleModel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/vehicle_models/${id}/enable`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vehicle_models'] })
      qc.invalidateQueries({ queryKey: ['vehicle_model-options'] })
    },
  })
}
