import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, Profile } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  d_type?: string // 'people' | 'vehicles'
  page?: number
  per_page?: number
}

export function useProfiles(params: ListParams) {
  return useQuery({
    queryKey: ['profiles', params],
    queryFn: async () => {
      const r = await api.get<Paginated<Profile>>('/profiles', { params })
      return r.data
    },
  })
}

export function useProfile(id: number | null) {
  return useQuery({
    queryKey: ['profile', id],
    queryFn: async () => {
      const r = await api.get<{ data: Profile }>(`/profiles/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

// Lista liviana de perfiles activos para selects (filtrada por d_type).
export function useProfileOptions(dType?: string) {
  return useQuery({
    queryKey: ['profile-options', dType],
    queryFn: async () => {
      const r = await api.get<Paginated<Profile>>('/profiles', {
        params: { per_page: 1000, active: 'true', d_type: dType },
      })
      return r.data.data
    },
    staleTime: 60_000,
  })
}

export function useSaveProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; profile: Partial<Profile> }) => {
      if (input.id) {
        const r = await api.patch<{ data: Profile }>(`/profiles/${input.id}`, { profile: input.profile })
        return r.data.data
      }
      const r = await api.post<{ data: Profile }>('/profiles', { profile: input.profile })
      return r.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profiles'] })
    },
  })
}

export function useDisableProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/profiles/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profiles'] }),
  })
}

export function useEnableProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/profiles/${id}/enable`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profiles'] }),
  })
}
