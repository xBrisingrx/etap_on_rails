import { useState } from 'react'
import { Users, Truck } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useRenovationSummary } from './useRenovationSummary'
import type { DType, RenovationStat } from '@/types'
import { cn } from '@/lib/utils'

// Color del relleno según qué tan saludable está la renovación.
function fillColor(percentage: number) {
  if (percentage >= 80) return 'bg-green-600'
  if (percentage >= 50) return 'bg-orange-500'
  return 'bg-red-500'
}

function Bar({ percentage, className }: { percentage: number; className?: string }) {
  return (
    <div className={cn('h-2.5 overflow-hidden rounded-full bg-muted', className)}>
      <div className={cn('h-full rounded-full transition-all', fillColor(percentage))} style={{ width: `${percentage}%` }} />
    </div>
  )
}

// Tarjeta clickeable con el % renovado de un tipo (personas / vehículos).
function SummaryCard({ icon, label, stat, onClick }: { icon: React.ReactNode; label: string; stat: RenovationStat; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="space-y-2 rounded-lg border bg-background p-4 text-left transition-colors hover:bg-muted/40"
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-medium">
          {icon} {label}
        </span>
        <span className="text-lg font-semibold tabular-nums">{stat.percentage}%</span>
      </div>
      <Bar percentage={stat.percentage} />
      <p className="text-xs text-muted-foreground">
        {stat.valid} de {stat.total} documentos vigentes
      </p>
    </button>
  )
}

// Detalle (estilo show): % renovado de cada documento que vence.
function DetailSheet({ label, stat, open, onClose }: { label: string; stat: RenovationStat | null; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="overflow-y-auto">
        {stat && (
          <>
            <SheetHeader>
              <SheetTitle>Renovaciones · {label}</SheetTitle>
              <SheetDescription>
                {stat.valid} de {stat.total} documentos vigentes ({stat.percentage}%)
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-3">
              <Bar percentage={stat.percentage} className="h-3" />

              <div className="space-y-2 border-t pt-4">
                <h3 className="text-sm font-medium text-muted-foreground">Por documento ({stat.documents.length})</h3>
                {stat.documents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin documentos que venzan asignados.</p>
                ) : (
                  <ul className="space-y-3">
                    {stat.documents.map((d) => (
                      <li key={d.id} className="space-y-1.5 rounded border bg-muted/30 px-3 py-2">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="truncate font-medium" title={d.name}>
                            {d.name}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            <span className="font-semibold">{d.percentage}%</span>{' '}
                            <span className="text-muted-foreground">
                              ({d.valid}/{d.total})
                            </span>
                          </span>
                        </div>
                        <Bar percentage={d.percentage} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

export function RenovationProgress() {
  const { data, isLoading } = useRenovationSummary()
  const [openType, setOpenType] = useState<DType | null>(null)

  if (isLoading || !data) {
    return <div className="h-24 animate-pulse rounded-lg border bg-muted/30" />
  }

  const stat = openType === 'people' ? data.people : openType === 'vehicles' ? data.vehicles : null

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SummaryCard
          icon={<Users className="size-4 text-primary" />}
          label="Personas"
          stat={data.people}
          onClick={() => setOpenType('people')}
        />
        <SummaryCard
          icon={<Truck className="size-4 text-orange-600" />}
          label="Vehículos"
          stat={data.vehicles}
          onClick={() => setOpenType('vehicles')}
        />
      </div>

      <DetailSheet
        label={openType === 'people' ? 'Personas' : 'Vehículos'}
        stat={stat}
        open={openType !== null}
        onClose={() => setOpenType(null)}
      />
    </>
  )
}
