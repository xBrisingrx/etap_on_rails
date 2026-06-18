import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, User } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  page?: number
  per_page?: number
}

export interface UserInput {
  name: string
  username?: string // solo se envía al crear
  email_address: string
  role: 'admin' | 'user'
  password?: string
}

export function useUsers(params: ListParams) {
  return useQuery({
    queryKey: ['users', params],
    queryFn: async () => {
      const r = await api.get<Paginated<User>>('/users', { params })
      return r.data
    },
  })
}

export function useSaveUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; user: UserInput }) => {
      if (input.id) {
        const { username: _ignored, ...editable } = input.user
        const r = await api.patch<{ data: User }>(`/users/${input.id}`, { user: editable })
        return r.data.data
      }
      const r = await api.post<{ data: User }>('/users', { user: input.user })
      return r.data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useDisableUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/users/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useEnableUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.patch(`/users/${id}/enable`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })
}
