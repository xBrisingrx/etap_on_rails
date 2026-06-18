import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ProfileDocument } from '@/types'

// Documentos asignados a un perfil (documents_profiles), anidado bajo /profiles/:id.
export function useProfileDocuments(profileId: number | null) {
  return useQuery({
    queryKey: ['profile-documents', profileId],
    queryFn: async () => {
      const r = await api.get<{ data: ProfileDocument[] }>(`/profiles/${profileId}/documents_profiles`)
      return r.data.data
    },
    enabled: !!profileId,
  })
}

export function useAddProfileDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { profileId: number; document_id: number; start_date?: string }) => {
      const r = await api.post<{ data: ProfileDocument }>(`/profiles/${input.profileId}/documents_profiles`, {
        documents_profile: { document_id: input.document_id, start_date: input.start_date },
      })
      return r.data.data
    },
    onSuccess: (_, vars) => qc.invalidateQueries({ queryKey: ['profile-documents', vars.profileId] }),
  })
}

export function useRemoveProfileDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { profileId: number; id: number; end_date?: string }) => {
      await api.delete(`/profiles/${input.profileId}/documents_profiles/${input.id}`, {
        params: { end_date: input.end_date },
      })
    },
    onSuccess: (_, vars) => qc.invalidateQueries({ queryKey: ['profile-documents', vars.profileId] }),
  })
}
