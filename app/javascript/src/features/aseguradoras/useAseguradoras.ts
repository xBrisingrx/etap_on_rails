import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, Aseguradora, FleetVehicle, FleetPoolVehicle } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  page?: number
  per_page?: number
}

export function useAseguradoras(params: ListParams) {
  return useQuery({
    queryKey: ['aseguradoras', params],
    queryFn: async () => {
      const r = await api.get<Paginated<Aseguradora>>('/aseguradoras', { params })
      return r.data
    },
  })
}

export function useAseguradora(id: number | null) {
  return useQuery({
    queryKey: ['aseguradora', id],
    queryFn: async () => {
      const r = await api.get<{ data: Aseguradora }>(`/aseguradoras/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Vehículos de la flota de la aseguradora (los que tienen el Seguro apuntando a ella).
export function useFleet(aseguradoraId: number | null) {
  return useQuery({
    queryKey: ['aseguradora-fleet', aseguradoraId],
    queryFn: async () => {
      const r = await api.get<{ data: FleetVehicle[] }>(`/aseguradoras/${aseguradoraId}/vehicles`)
      return r.data.data
    },
    enabled: !!aseguradoraId,
  })
}

// Pool de vehículos con el Seguro asignado (candidatos de flota), con su aseguradora actual.
export function useFleetPool(enabled: boolean) {
  return useQuery({
    queryKey: ['aseguradora-fleet-pool'],
    queryFn: async () => {
      const r = await api.get<{ data: FleetPoolVehicle[] }>('/aseguradoras/fleet_pool')
      return r.data.data
    },
    enabled,
  })
}

// Sincroniza la flota de una aseguradora (PATCH /aseguradoras/:id/vehicles).
export function useSetFleet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { aseguradoraId: number; vehicle_ids: number[] }) => {
      const r = await api.patch<{ data: FleetVehicle[] }>(`/aseguradoras/${input.aseguradoraId}/vehicles`, {
        vehicle_ids: input.vehicle_ids,
      })
      return r.data.data
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['aseguradoras'] })
      qc.invalidateQueries({ queryKey: ['aseguradora-fleet', vars.aseguradoraId] })
      qc.invalidateQueries({ queryKey: ['aseguradora-fleet-pool'] })
    },
  })
}

export function useSaveAseguradora() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; aseguradora: Partial<Aseguradora> }) => {
      if (input.id) {
        const r = await api.patch<{ data: Aseguradora }>(`/aseguradoras/${input.id}`, { aseguradora: input.aseguradora })
        return r.data.data
      }
      const r = await api.post<{ data: Aseguradora }>('/aseguradoras', { aseguradora: input.aseguradora })
      return r.data.data
    },
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['aseguradoras'] })
      qc.invalidateQueries({ queryKey: ['aseguradora', saved.id] })
    },
  })
}

export function useDisableAseguradora() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/aseguradoras/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['aseguradoras'] }),
  })
}

export function useEnableAseguradora() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/aseguradoras/${id}/enable`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['aseguradoras'] }),
  })
}
