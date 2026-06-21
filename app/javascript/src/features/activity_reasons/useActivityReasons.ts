import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, ActivityReason, ActivityKind, DType } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  d_type?: DType
  kind?: ActivityKind
  page?: number
  per_page?: number
}

export function useActivityReasons(params: ListParams) {
  return useQuery({
    queryKey: ['activity_reasons', params],
    queryFn: async () => {
      const r = await api.get<Paginated<ActivityReason>>('/activity_reasons', { params })
      return r.data
    },
  })
}

export function useActivityReason(id: number | null) {
  return useQuery({
    queryKey: ['activity_reason', id],
    queryFn: async () => {
      const r = await api.get<{ data: ActivityReason }>(`/activity_reasons/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Lista liviana de motivos activos para selects (filtrada por d_type + kind).
export function useActivityReasonOptions(dType: DType, kind: ActivityKind) {
  return useQuery({
    queryKey: ['activity_reason-options', dType, kind],
    queryFn: async () => {
      const r = await api.get<Paginated<ActivityReason>>('/activity_reasons', {
        params: { per_page: 1000, active: 'true', d_type: dType, kind },
      })
      return r.data.data
    },
    staleTime: 60_000,
  })
}

export function useSaveActivityReason() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; activity_reason: Partial<ActivityReason> }) => {
      if (input.id) {
        const r = await api.patch<{ data: ActivityReason }>(`/activity_reasons/${input.id}`, { activity_reason: input.activity_reason })
        return r.data.data
      }
      const r = await api.post<{ data: ActivityReason }>('/activity_reasons', { activity_reason: input.activity_reason })
      return r.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['activity_reasons'] })
      qc.invalidateQueries({ queryKey: ['activity_reason-options'] })
    },
  })
}

export function useDisableActivityReason() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/activity_reasons/${id}`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['activity_reasons'] })
      qc.invalidateQueries({ queryKey: ['activity_reason-options'] })
    },
  })
}

export function useEnableActivityReason() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/activity_reasons/${id}/enable`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['activity_reasons'] })
      qc.invalidateQueries({ queryKey: ['activity_reason-options'] })
    },
  })
}
