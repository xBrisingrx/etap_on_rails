import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CalendarDays, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useExpirations } from '@/features/calendar/useExpirations'
import { RenovationProgress } from '@/features/calendar/RenovationProgress'
import { ResourcesSummary } from '@/features/calendar/ResourcesSummary'
import type { ExpirationEvent } from '@/types'
import { cn } from '@/lib/utils'

const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]
const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`

export function CalendarPage() {
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth()) // 0-based
  const [dType, setDType] = useState('')
  const [selected, setSelected] = useState<ExpirationEvent | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const from = ymd(year, month, 1)
  const to = ymd(year, month, daysInMonth)

  const { data: events = [], isLoading } = useExpirations({ from, to, d_type: dType || undefined })

  // Eventos agrupados por día (YYYY-MM-DD).
  const byDay = useMemo(() => {
    const map = new Map<string, ExpirationEvent[]>()
    for (const e of events) {
      const arr = map.get(e.date) ?? []
      arr.push(e)
      map.set(e.date, arr)
    }
    return map
  }, [events])

  // Celdas de la grilla (lunes a domingo), con offset inicial.
  const cells = useMemo(() => {
    const firstWeekday = new Date(year, month, 1).getDay() // 0=Dom..6=Sáb
    const offset = (firstWeekday + 6) % 7 // Lunes=0
    const list: (number | null)[] = Array(offset).fill(null)
    for (let d = 1; d <= daysInMonth; d++) list.push(d)
    while (list.length % 7 !== 0) list.push(null)
    return list
  }, [year, month, daysInMonth])

  function prevMonth() {
    if (month === 0) {
      setMonth(11)
      setYear((y) => y - 1)
    } else setMonth((m) => m - 1)
  }
  function nextMonth() {
    if (month === 11) {
      setMonth(0)
      setYear((y) => y + 1)
    } else setMonth((m) => m + 1)
  }
  function goToday() {
    setYear(today.getFullYear())
    setMonth(today.getMonth())
  }

  const todayStr = ymd(today.getFullYear(), today.getMonth(), today.getDate())

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setSidebarOpen((o) => !o)}
            title={sidebarOpen ? 'Ocultar panel' : 'Mostrar panel'}
          >
            {sidebarOpen ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
          </Button>
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold">
              <CalendarDays className="size-6 text-primary" /> Calendario de vencimientos
            </h1>
            <p className="text-sm text-muted-foreground">Documentos que vencen cada día. Hacé click para ver a quiénes.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={dType}
            onChange={(e) => setDType(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            <option value="">Todos</option>
            <option value="people">Personas</option>
            <option value="vehicles">Vehículos</option>
          </select>
          <Button variant="outline" size="sm" onClick={goToday}>
            Hoy
          </Button>
        </div>
      </div>

      <div className="flex gap-4">
        {/* Sidebar colapsable */}
        <div
          className={cn(
            'shrink-0 overflow-hidden transition-all duration-300 ease-in-out',
            sidebarOpen ? 'w-72 opacity-100' : 'w-0 opacity-0',
          )}
        >
          <div className="w-72 space-y-3">
            <RenovationProgress />
            <ResourcesSummary />
          </div>
        </div>

        {/* Calendario */}
        <div className="min-w-0 flex-1">
          <div className="rounded-lg border bg-background">
            <div className="flex items-center justify-between border-b p-3">
              <Button variant="ghost" size="icon" onClick={prevMonth} title="Mes anterior">
                <ChevronLeft className="size-4" />
              </Button>
              <div className="text-lg font-medium">
                {MONTHS[month]} {year}
                {isLoading && <span className="ml-2 text-xs text-muted-foreground">cargando…</span>}
              </div>
              <Button variant="ghost" size="icon" onClick={nextMonth} title="Mes siguiente">
                <ChevronRight className="size-4" />
              </Button>
            </div>

            <div className="grid grid-cols-7 border-b text-center text-xs font-medium text-muted-foreground">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-2">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {cells.map((day, i) => {
                if (day === null) return <div key={i} className="min-h-24 border-b border-r bg-muted/20" />
                const dateStr = ymd(year, month, day)
                const dayEvents = byDay.get(dateStr) ?? []
                const isToday = dateStr === todayStr
                return (
                  <div key={i} className="min-h-24 space-y-1 border-b border-r p-1.5">
                    <div className={cn('text-right text-xs', isToday && 'font-bold text-primary')}>
                      <span className={cn(isToday && 'rounded bg-primary px-1.5 py-0.5 text-primary-foreground')}>{day}</span>
                    </div>
                    <div className="space-y-1">
                      {dayEvents.map((e, idx) => (
                        <button
                          key={idx}
                          onClick={() => setSelected(e)}
                          title={`${e.document.name} · ${e.count}`}
                          className={cn(
                            'flex w-full items-center justify-between gap-1 rounded px-1.5 py-0.5 text-left text-xs',
                            e.d_type === 'people'
                              ? 'bg-primary/15 text-primary hover:bg-primary/25'
                              : 'bg-orange-500/15 text-orange-700 hover:bg-orange-500/25',
                          )}
                        >
                          <span className="truncate">{e.document.name}</span>
                          <span className="shrink-0 font-semibold">{e.count}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Modal con la lista de personas/vehículos */}
      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Vence: {selected?.document.name}</DialogTitle>
            <DialogDescription>
              {selected && (
                <>
                  {selected.date} ·{' '}
                  {selected.assignated_type === 'Person' ? 'Personas' : 'Vehículos'} ({selected.count})
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            {selected?.items.map((it) => (
              <div key={`${it.type}-${it.id}`} className="flex items-center justify-between rounded border bg-muted/30 px-3 py-2 text-sm">
                <span>{it.label}</span>
                <Badge variant="outline">{it.type === 'Person' ? 'Persona' : 'Vehículo'}</Badge>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
