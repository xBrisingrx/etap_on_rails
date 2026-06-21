import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, Vehicle } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  page?: number
  per_page?: number
}

export type VehicleInput = Record<string, string | number | null | undefined>

export function useVehicles(params: ListParams) {
  return useQuery({
    queryKey: ['vehicles', params],
    queryFn: async () => {
      const r = await api.get<Paginated<Vehicle>>('/vehicles', { params })
      return r.data
    },
  })
}

export function useVehicle(id: number | null) {
  return useQuery({
    queryKey: ['vehicle', id],
    queryFn: async () => {
      const r = await api.get<{ data: Vehicle }>(`/vehicles/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Construye multipart con los campos + las imágenes nuevas (vehicle[images][]).
function buildFormData(vehicle: VehicleInput, images: File[]) {
  const fd = new FormData()
  Object.entries(vehicle).forEach(([k, v]) => {
    if (v !== undefined && v !== null) fd.append(`vehicle[${k}]`, String(v))
  })
  images.forEach((file) => fd.append('vehicle[images][]', file))
  return fd
}

export function useSaveVehicle() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; vehicle: VehicleInput; images: File[] }) => {
      const fd = buildFormData(input.vehicle, input.images)
      if (input.id) {
        const r = await api.patch<{ data: Vehicle }>(`/vehicles/${input.id}`, fd)
        return r.data.data
      }
      const r = await api.post<{ data: Vehicle }>('/vehicles', fd)
      return r.data.data
    },
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['vehicles'] })
      qc.invalidateQueries({ queryKey: ['vehicle', saved.id] })
    },
  })
}

// Baja (action=baja) y alta (action=alta) llevan motivo + detalle + fecha.
export interface StatusChangeInput {
  id: number
  activity_reason_id: number
  description?: string
  date?: string
}

export function useDisableVehicle() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: StatusChangeInput) => {
      await api.delete(`/vehicles/${id}`, { data: body })
    },
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ['vehicles'] })
      qc.invalidateQueries({ queryKey: ['activity_histories', 'vehicles', id] })
    },
  })
}

export function useEnableVehicle() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: StatusChangeInput) => {
      await api.patch(`/vehicles/${id}/enable`, body)
    },
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ['vehicles'] })
      qc.invalidateQueries({ queryKey: ['activity_histories', 'vehicles', id] })
    },
  })
}

export function useDeleteVehicleImage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { vehicleId: number; imageId: number }) => {
      await api.delete(`/vehicles/${input.vehicleId}/images/${input.imageId}`)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['vehicle', vars.vehicleId] })
      qc.invalidateQueries({ queryKey: ['vehicles'] })
    },
  })
}
