import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { AssignatedType, Paginated, Person, Vehicle } from '@/types'
import type { ComboboxOption } from '@/components/ui/combobox'

// Opciones (para Combobox) de personas o vehículos activos, según el tipo.
export function useAssignatedOptions(assignatedType: AssignatedType) {
  return useQuery<ComboboxOption[]>({
    queryKey: ['assignated-options', assignatedType],
    queryFn: async () => {
      if (assignatedType === 'Person') {
        const r = await api.get<Paginated<Person>>('/people', { params: { per_page: 1000, active: 'true' } })
        return r.data.data.map((p) => ({ value: p.id, label: `${p.fullname} (leg. ${p.file})` }))
      }
      const r = await api.get<Paginated<Vehicle>>('/vehicles', { params: { per_page: 1000, active: 'true' } })
      return r.data.data.map((v) => ({ value: v.id, label: v.domain ? `${v.code} · ${v.domain}` : v.code }))
    },
    staleTime: 60_000,
  })
}
