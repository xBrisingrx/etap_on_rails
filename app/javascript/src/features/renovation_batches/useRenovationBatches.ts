import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { BatchDocument, BatchTarget, RenovationBatch } from '@/types'

// Documentos que se cargan en lote (hoy: Patente).
export function useBatchDocuments() {
  return useQuery({
    queryKey: ['renovation-batches', 'documents'],
    queryFn: async () => {
      const r = await api.get<{ data: BatchDocument[] }>('/renovation_batches/documents')
      return r.data.data
    },
  })
}

// Vehículos que tienen el documento asignado: los que se pueden seleccionar.
export function useBatchTargets(documentId: number | null) {
  return useQuery({
    queryKey: ['renovation-batches', 'targets', documentId],
    queryFn: async () => {
      const r = await api.get<{ data: BatchTarget[] }>('/renovation_batches/targets', {
        params: { document_id: documentId },
      })
      return r.data.data
    },
    enabled: !!documentId,
  })
}

// Histórico de cargas del documento.
export function useRenovationBatches(documentId: number | null) {
  return useQuery({
    queryKey: ['renovation-batches', 'list', documentId],
    queryFn: async () => {
      const r = await api.get<{ data: RenovationBatch[] }>('/renovation_batches', {
        params: { document_id: documentId },
      })
      return r.data.data
    },
    enabled: !!documentId,
  })
}

// Carga el lote y lo propaga como renovación a los vehículos seleccionados.
export function useCreateRenovationBatch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      documentId: number
      renovation_date: string
      expiration_date: string
      receipt_number?: string
      files: File[]
      assignated_ids: number[]
    }) => {
      const fd = new FormData()
      fd.append('renovation_batch[document_id]', String(input.documentId))
      fd.append('renovation_batch[renovation_date]', input.renovation_date)
      fd.append('renovation_batch[expiration_date]', input.expiration_date)
      if (input.receipt_number) fd.append('renovation_batch[receipt_number]', input.receipt_number)
      input.files.forEach((f) => fd.append('renovation_batch[files][]', f))
      input.assignated_ids.forEach((id) => fd.append('assignated_ids[]', String(id)))

      const r = await api.post<{ data: RenovationBatch; meta: { renovations: number } }>(
        '/renovation_batches',
        fd,
      )
      return r.data
    },
    onSuccess: () => invalidate(qc),
  })
}

export function useDisableRenovationBatch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/renovation_batches/${id}`)
    },
    onSuccess: () => invalidate(qc),
  })
}

// El fan-out crea o da de baja renovaciones: hay que refrescar lo que las lee
// (calendario, cuadros del calendario y vencimientos por registro).
function invalidate(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['renovation-batches'] })
  qc.invalidateQueries({ queryKey: ['expirations'] })
  qc.invalidateQueries({ queryKey: ['assignments-documents'] })
}
