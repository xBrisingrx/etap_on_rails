import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { AssignatedType, AssignmentDocument } from '@/types'

interface Target {
  assignatedType: AssignatedType
  assignatedId: number | null
  active?: string // 'true' (default backend) | 'all'
}

export function useAssignmentsDocuments({ assignatedType, assignatedId, active }: Target) {
  return useQuery({
    queryKey: ['assignments-documents', assignatedType, assignatedId, active],
    queryFn: async () => {
      const r = await api.get<{ data: AssignmentDocument[] }>('/assignments_documents', {
        params: { assignated_type: assignatedType, assignated_id: assignatedId, active },
      })
      return r.data.data
    },
    enabled: !!assignatedId,
  })
}

export function useAddAssignmentDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      assignatedType: AssignatedType
      assignatedId: number
      document_id: number
      start_date?: string
    }) => {
      const r = await api.post<{ data: AssignmentDocument }>('/assignments_documents', {
        assignments_document: {
          assignated_type: input.assignatedType,
          assignated_id: input.assignatedId,
          document_id: input.document_id,
          start_date: input.start_date,
        },
      })
      return r.data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assignments-documents'] }),
  })
}

export function useDisableAssignmentDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: number; end_date?: string }) => {
      await api.delete(`/assignments_documents/${input.id}`, { params: { end_date: input.end_date } })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assignments-documents'] }),
  })
}
