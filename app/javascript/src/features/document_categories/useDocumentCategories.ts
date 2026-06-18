import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, DocumentCategory } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  page?: number
  per_page?: number
}

export function useDocumentCategories(params: ListParams) {
  return useQuery({
    queryKey: ['document_categories', params],
    queryFn: async () => {
      const r = await api.get<Paginated<DocumentCategory>>('/document_categories', { params })
      return r.data
    },
  })
}

export function useDocumentCategory(id: number | null) {
  return useQuery({
    queryKey: ['document_category', id],
    queryFn: async () => {
      const r = await api.get<{ data: DocumentCategory }>(`/document_categories/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Lista liviana de categorías de documento activas para usar en selects.
export function useDocumentCategoryOptions() {
  return useQuery({
    queryKey: ['document_category-options'],
    queryFn: async () => {
      const r = await api.get<Paginated<DocumentCategory>>('/document_categories', { params: { per_page: 1000, active: 'true' } })
      return r.data.data
    },
    staleTime: 60_000,
  })
}

export function useSaveDocumentCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; document_category: Partial<DocumentCategory> }) => {
      if (input.id) {
        const r = await api.patch<{ data: DocumentCategory }>(`/document_categories/${input.id}`, { document_category: input.document_category })
        return r.data.data
      }
      const r = await api.post<{ data: DocumentCategory }>('/document_categories', { document_category: input.document_category })
      return r.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['document_categories'] })
      qc.invalidateQueries({ queryKey: ['document_category-options'] })
    },
  })
}

export function useDisableDocumentCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/document_categories/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['document_categories'] }),
  })
}

export function useEnableDocumentCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/document_categories/${id}/enable`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['document_categories'] }),
  })
}
