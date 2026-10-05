import { Users, Truck, ShieldCheck } from 'lucide-react'
import { useResourcesSummary } from './useResourcesSummary'
import type { ResourceStat } from '@/types'

function Row({ icon, label, stat }: { icon: React.ReactNode; label: string; stat: ResourceStat }) {
  return (
    <div className="flex items-center justify-between border-b px-4 py-2.5 last:border-b-0">
      <span className="flex items-center gap-2 text-sm font-medium">
        {icon} {label}
      </span>
      <div className="flex items-center gap-3">
        <span className="inline-flex size-7 items-center justify-center rounded-full bg-green-600 text-xs font-bold text-white">
          {stat.enabled}
        </span>
        <span className="inline-flex size-7 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">
          {stat.disabled}
        </span>
      </div>
    </div>
  )
}

function Pct({ value, variant }: { value: number; variant: 'green' | 'red' }) {
  const bg = variant === 'green' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
  const emoji = variant === 'green' ? '👍' : '👎'
  return (
    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-semibold ${bg}`}>
      {emoji} {value}%
    </span>
  )
}

export function ResourcesSummary() {
  const { data, isLoading } = useResourcesSummary()

  if (isLoading || !data) {
    return <div className="h-48 animate-pulse rounded-lg border bg-muted/30" />
  }

  const totalAll = data.people.total + data.vehicles.total
  const enabledAll = data.people.enabled + data.vehicles.enabled
  const disabledAll = totalAll - enabledAll
  const enabledPct = totalAll === 0 ? 0 : Math.round((enabledAll / totalAll) * 100)
  const disabledPct = totalAll === 0 ? 0 : 100 - enabledPct

  return (
    <div className="rounded-lg border bg-background">
      {/* Encabezado */}
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <ShieldCheck className="size-5 text-primary" />
        <h2 className="text-base font-semibold">Recursos</h2>
      </div>

      {/* Filas */}
      <Row
        icon={<Users className="size-4 text-primary" />}
        label="Personal"
        stat={data.people}
      />
      <Row
        icon={<Truck className="size-4 text-orange-600" />}
        label="Vehículos"
        stat={data.vehicles}
      />

      {/* Porcentajes */}
      <div className="flex items-center justify-around px-4 py-3">
        <div className="flex flex-col items-center gap-1">
          <span className="text-xs text-muted-foreground">Habilitados</span>
          <Pct value={enabledPct} variant="green" />
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="text-xs text-muted-foreground">Inhabilitados</span>
          <Pct value={disabledPct} variant="red" />
        </div>
      </div>
    </div>
  )
}
