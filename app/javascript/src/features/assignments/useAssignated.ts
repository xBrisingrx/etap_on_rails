import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { AssignatedType, Paginated, Person, Vehicle } from '@/types'
import type { ComboboxOption } from '@/components/ui/combobox'

// Opciones (para Combobox) de personas o vehículos.
//
// Incluye los activos y, además, los dados de baja que quedaron "en proceso":
// a esos hay que poder cargarles los documentos que exige el motivo de baja,
// que es justamente lo que les falta para cerrarla. El resto de los inactivos
// no se ofrece.
export function useAssignatedOptions(assignatedType: AssignatedType) {
  return useQuery<ComboboxOption[]>({
    queryKey: ['assignated-options', assignatedType],
    queryFn: async () => {
      // active: 'all' y se filtra acá: el endpoint ya devuelve active e in_process.
      if (assignatedType === 'Person') {
        const r = await api.get<Paginated<Person>>('/people', { params: { per_page: 1000, active: 'all' } })
        return r.data.data
          .filter((p) => p.active || p.in_process)
          .map((p) => ({
            value: p.id,
            label: `${p.fullname} (leg. ${p.file})${p.active ? '' : ' · baja en proceso'}`,
          }))
      }
      const r = await api.get<Paginated<Vehicle>>('/vehicles', { params: { per_page: 1000, active: 'all' } })
      return r.data.data
        .filter((v) => v.active || v.in_process)
        .map((v) => ({
          value: v.id,
          label: `${v.domain ? `${v.code} · ${v.domain}` : v.code}${v.active ? '' : ' · baja en proceso'}`,
        }))
    },
    staleTime: 60_000,
  })
}
