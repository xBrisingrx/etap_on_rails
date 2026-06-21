import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, Person } from '@/types'

interface ListParams {
  q?: string
  active?: string // 'true' | 'false' | 'all'
  page?: number
  per_page?: number
}

export function usePeople(params: ListParams) {
  return useQuery({
    queryKey: ['people', params],
    queryFn: async () => {
      const r = await api.get<Paginated<Person>>('/people', { params })
      return r.data
    },
  })
}

export function usePerson(id: number | null) {
  return useQuery({
    queryKey: ['person', id],
    queryFn: async () => {
      const r = await api.get<{ data: Person }>(`/people/${id}`)
      return r.data.data
    },
    enabled: !!id,
  })
}

export type PersonFiles = {
  dni_file?: File | null
  cuil_file?: File | null
  start_activity_file?: File | null
}

// Multipart: campos + archivos opcionales (has_one_attached, reemplazan al existente).
function buildPersonFormData(person: Record<string, unknown>, files?: PersonFiles) {
  const fd = new FormData()
  Object.entries(person).forEach(([k, v]) => {
    if (v !== undefined && v !== null) fd.append(`person[${k}]`, String(v))
  })
  if (files) {
    ;(['dni_file', 'cuil_file', 'start_activity_file'] as const).forEach((k) => {
      const f = files[k]
      if (f) fd.append(`person[${k}]`, f)
    })
  }
  return fd
}

export function useSavePerson() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: number; person: Record<string, unknown>; files?: PersonFiles }) => {
      const fd = buildPersonFormData(input.person, input.files)
      if (input.id) {
        const r = await api.patch<{ data: Person }>(`/people/${input.id}`, fd)
        return r.data.data
      }
      const r = await api.post<{ data: Person }>('/people', fd)
      return r.data.data
    },
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['people'] })
      qc.invalidateQueries({ queryKey: ['person', saved.id] })
    },
  })
}

// Baja (action=baja) y alta (action=alta) llevan motivo + detalle + fecha.
export interface StatusChangeInput {
  id: number
  activity_reason_id: number
  description?: string
  date?: string
}

export function useDisablePerson() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: StatusChangeInput) => {
      await api.delete(`/people/${id}`, { data: body })
    },
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ['people'] })
      qc.invalidateQueries({ queryKey: ['activity_histories', 'people', id] })
    },
  })
}

export function useEnablePerson() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: StatusChangeInput) => {
      await api.patch(`/people/${id}/enable`, body)
    },
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ['people'] })
      qc.invalidateQueries({ queryKey: ['activity_histories', 'people', id] })
    },
  })
}
