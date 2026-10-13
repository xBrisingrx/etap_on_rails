import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ComplianceLookupResult, ComplianceResult } from '@/types'

// Búsqueda por DNI o dominio (vista del portero, requiere sesión).
export function useComplianceLookup() {
  return useMutation({
    mutationFn: async (q: string) => {
      const r = await api.get<ComplianceLookupResult>('/compliance/lookup', { params: { q } })
      return r.data
    },
  })
}

// Resultado de la verificación (pantalla pública del QR, sin sesión).
export function useVerification(token: string | undefined) {
  return useQuery({
    queryKey: ['compliance', token],
    queryFn: async () => {
      const r = await api.get<{ data: ComplianceResult }>(`/compliance/${token}`)
      return r.data.data
    },
    enabled: !!token,
    retry: false, // un token inválido o vencido no se reintenta
  })
}
