import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { DocumentRenovation } from '@/types'

export function useRenovations(assignmentsDocumentId: number | null) {
  return useQuery({
    queryKey: ['renovations', assignmentsDocumentId],
    queryFn: async () => {
      const r = await api.get<{ data: DocumentRenovation[] }>(
        `/assignments_documents/${assignmentsDocumentId}/document_renovations`,
      )
      return r.data.data
    },
    enabled: !!assignmentsDocumentId,
  })
}

export function useAddRenovation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      assignmentsDocumentId: number
      renovation_date?: string
      expiration_date?: string
      comment?: string
      files: File[]
    }) => {
      const fd = new FormData()
      if (input.renovation_date) fd.append('document_renovation[renovation_date]', input.renovation_date)
      if (input.expiration_date) fd.append('document_renovation[expiration_date]', input.expiration_date)
      if (input.comment) fd.append('document_renovation[comment]', input.comment)
      input.files.forEach((f) => fd.append('document_renovation[files][]', f))
      const r = await api.post<{ data: DocumentRenovation }>(
        `/assignments_documents/${input.assignmentsDocumentId}/document_renovations`,
        fd,
      )
      return r.data.data
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['renovations', vars.assignmentsDocumentId] })
      // la tabla de documentos muestra el último vencimiento/archivo: refrescarla
      qc.invalidateQueries({ queryKey: ['assignments-documents'] })
    },
  })
}

export function useDisableRenovation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { assignmentsDocumentId: number; id: number }) => {
      await api.delete(`/assignments_documents/${input.assignmentsDocumentId}/document_renovations/${input.id}`)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['renovations', vars.assignmentsDocumentId] })
      qc.invalidateQueries({ queryKey: ['assignments-documents'] })
    },
  })
}
