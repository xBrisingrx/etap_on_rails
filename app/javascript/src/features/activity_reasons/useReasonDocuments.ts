import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ReasonDocument } from '@/types'

// Documentos que exige un motivo de baja, anidado bajo /activity_reasons/:id.
export function useReasonDocuments(reasonId: number | null) {
  return useQuery({
    queryKey: ['reason-documents', reasonId],
    queryFn: async () => {
      const r = await api.get<{ data: ReasonDocument[] }>(`/activity_reasons/${reasonId}/activity_reason_documents`)
      return r.data.data
    },
    enabled: !!reasonId,
  })
}

export function useAddReasonDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { reasonId: number; document_id: number }) => {
      const r = await api.post<{ data: ReasonDocument }>(
        `/activity_reasons/${input.reasonId}/activity_reason_documents`,
        { activity_reason_document: { document_id: input.document_id } },
      )
      return r.data.data
    },
    onSuccess: (_, vars) => qc.invalidateQueries({ queryKey: ['reason-documents', vars.reasonId] }),
  })
}

export function useRemoveReasonDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { reasonId: number; id: number }) => {
      await api.delete(`/activity_reasons/${input.reasonId}/activity_reason_documents/${input.id}`)
    },
    onSuccess: (_, vars) => qc.invalidateQueries({ queryKey: ['reason-documents', vars.reasonId] }),
  })
}
