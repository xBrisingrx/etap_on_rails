import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { AssignatedType, AssignmentProfile } from '@/types'

interface Target {
  assignatedType: AssignatedType
  assignatedId: number | null
  active?: string // 'true' (default backend) | 'all'
}

export function useAssignmentsProfiles({ assignatedType, assignatedId, active }: Target) {
  return useQuery({
    queryKey: ['assignments-profiles', assignatedType, assignatedId, active],
    queryFn: async () => {
      const r = await api.get<{ data: AssignmentProfile[] }>('/assignments_profiles', {
        params: { assignated_type: assignatedType, assignated_id: assignatedId, active },
      })
      return r.data.data
    },
    enabled: !!assignatedId,
  })
}

// Asignar/quitar/reactivar un perfil dispara la cascada de documentos: invalidamos ambos.
function invalidateAssignments(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['assignments-profiles'] })
  qc.invalidateQueries({ queryKey: ['assignments-documents'] })
}

export function useAddAssignmentProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      assignatedType: AssignatedType
      assignatedId: number
      profile_id: number
      start_date?: string
    }) => {
      const r = await api.post<{ data: AssignmentProfile }>('/assignments_profiles', {
        assignments_profile: {
          assignated_type: input.assignatedType,
          assignated_id: input.assignatedId,
          profile_id: input.profile_id,
          start_date: input.start_date,
        },
      })
      return r.data.data
    },
    onSuccess: () => invalidateAssignments(qc),
  })
}

export function useDisableAssignmentProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: number; end_date?: string }) => {
      await api.delete(`/assignments_profiles/${input.id}`, { params: { end_date: input.end_date } })
    },
    onSuccess: () => invalidateAssignments(qc),
  })
}

export function useReactivateAssignmentProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: number; start_date?: string }) => {
      await api.patch(`/assignments_profiles/${input.id}/reactivate`, { start_date: input.start_date })
    },
    onSuccess: () => invalidateAssignments(qc),
  })
}
