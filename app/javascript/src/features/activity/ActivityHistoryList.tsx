import { ArrowDownCircle, ArrowUpCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useActivityHistories } from './useActivityHistories'

function formatDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}-${m}-${y.slice(2)}`
}

// Histórico de altas y bajas de una persona/vehículo (timeline).
export function ActivityHistoryList({ scope, id }: { scope: 'people' | 'vehicles'; id: number | null }) {
  const { data, isLoading } = useActivityHistories(scope, id)

  if (isLoading) return <p className="text-sm text-muted-foreground">Cargando histórico…</p>
  if (!data || data.length === 0) return <p className="text-sm text-muted-foreground">Sin movimientos registrados.</p>

  return (
    <ul className="space-y-3">
      {data.map((h) => {
        const isBaja = h.action === 'baja'
        return (
          <li key={h.id} className="flex gap-3">
            <div className="mt-0.5">
              {isBaja ? (
                <ArrowDownCircle className="size-5 text-destructive" />
              ) : (
                <ArrowUpCircle className="size-5 text-primary" />
              )}
            </div>
            <div className="flex-1 space-y-0.5">
              <div className="flex items-center gap-2">
                <Badge variant={isBaja ? 'destructive' : 'default'}>{isBaja ? 'Baja' : 'Alta'}</Badge>
                <span className="font-medium">{h.reason}</span>
                <span className="ml-auto text-sm text-muted-foreground">{formatDate(h.date)}</span>
              </div>
              {h.description && <p className="text-sm text-muted-foreground">{h.description}</p>}
              {h.user && <p className="text-xs text-muted-foreground">por {h.user}</p>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
