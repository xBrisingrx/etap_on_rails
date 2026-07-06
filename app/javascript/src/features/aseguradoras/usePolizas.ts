import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Poliza } from '@/types'

// Histórico de pólizas de una aseguradora.
export function usePolizas(aseguradoraId: number | null) {
  return useQuery({
    queryKey: ['polizas', aseguradoraId],
    queryFn: async () => {
      const r = await api.get<{ data: Poliza[] }>(`/aseguradoras/${aseguradoraId}/polizas`)
      return r.data.data
    },
    enabled: !!aseguradoraId,
  })
}

// Carga una póliza y la propaga como renovación a la flota (o a los vehicle_ids elegidos).
export function useCreatePoliza() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      aseguradoraId: number
      renovation_date: string
      expiration_date: string
      number?: string
      files: File[]
      vehicle_ids?: number[] // opcional: acota el fan-out a un subconjunto de la flota
    }) => {
      const fd = new FormData()
      fd.append('poliza[renovation_date]', input.renovation_date)
      fd.append('poliza[expiration_date]', input.expiration_date)
      if (input.number) fd.append('poliza[number]', input.number)
      input.files.forEach((f) => fd.append('poliza[files][]', f))
      // Si no se pasan vehicle_ids, el backend cubre toda la flota.
      input.vehicle_ids?.forEach((id) => fd.append('vehicle_ids[]', String(id)))
      const r = await api.post<{ data: Poliza; meta: { renovations: number } }>(
        `/aseguradoras/${input.aseguradoraId}/polizas`,
        fd,
      )
      return r.data
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['polizas', vars.aseguradoraId] })
      // el fan-out genera renovaciones → refrescar vencimientos, calendario y matriz
      qc.invalidateQueries({ queryKey: ['aseguradoras'] })
      qc.invalidateQueries({ queryKey: ['expirations'] })
      qc.invalidateQueries({ queryKey: ['assignments-documents'] })
    },
  })
}

export function useDisablePoliza() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { aseguradoraId: number; id: number }) => {
      await api.delete(`/aseguradoras/${input.aseguradoraId}/polizas/${input.id}`)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['polizas', vars.aseguradoraId] })
      qc.invalidateQueries({ queryKey: ['expirations'] })
      qc.invalidateQueries({ queryKey: ['assignments-documents'] })
    },
  })
}
