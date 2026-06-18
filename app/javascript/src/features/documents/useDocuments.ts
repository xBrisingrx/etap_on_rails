import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, Document } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  d_type?: string // 'people' | 'vehicles'
  page?: number
  per_page?: number
}

export function useDocuments(params: ListParams) {
  return useQuery({
    queryKey: ['documents', params],
    queryFn: async () => {
      const r = await api.get<Paginated<Document>>('/documents', { params })
      return r.data
    },
  })
}

export function useDocument(id: number | null) {
  return useQuery({
    queryKey: ['document', id],
    queryFn: async () => {
      const r = await api.get<{ data: Document }>(`/documents/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Lista liviana de documentos activos para selects (filtrada por d_type).
export function useDocumentOptions(dType?: string) {
  return useQuery({
    queryKey: ['document-options', dType],
    queryFn: async () => {
      const r = await api.get<Paginated<Document>>('/documents', {
        params: { per_page: 1000, active: 'true', d_type: dType },
      })
      return r.data.data
    },
    staleTime: 60_000,
  })
}

export function useSaveDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; document: Partial<Document> }) => {
      if (input.id) {
        const r = await api.patch<{ data: Document }>(`/documents/${input.id}`, { document: input.document })
        return r.data.data
      }
      const r = await api.post<{ data: Document }>('/documents', { document: input.document })
      return r.data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] }),
  })
}

export function useDisableDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/documents/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] }),
  })
}

export function useEnableDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/documents/${id}/enable`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] }),
  })
}
