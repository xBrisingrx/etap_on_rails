import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'
import type { AssignmentDocument } from '@/types'

// Estado de vencimiento (color) según el último vencimiento del documento asignado.
// Rojo si venció, naranja si vence en ≤ 30 días, verde si vigente.
export function ExpirationBadge({ ad }: { ad: AssignmentDocument }) {
  if (!ad.document.expires) return <Badge variant="secondary">No vence</Badge>
  const exp = ad.last_renovation?.expiration_date
  if (!exp) return <Badge variant="destructive">Sin vencimiento</Badge>
  const date = formatDate(exp)
  const days = Math.ceil((new Date(exp).getTime() - Date.now()) / 86_400_000)
  if (days < 0) return <Badge variant="destructive">Vencido · {date}</Badge>
  if (days <= 30) return <Badge className="bg-orange-500 text-white">Por vencer · {date}</Badge>
  return <Badge className="bg-green-600 text-white">Vigente · {date}</Badge>
}
