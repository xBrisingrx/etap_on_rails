import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Users, Car, ChevronsUpDown, Check, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { useDocumentOptions } from '@/features/documents/useDocuments'

// Cada reporte es una descarga directa al endpoint (cookie de sesión same-origin).
const REPORTS = [
  {
    type: 'people',
    title: 'Vencimientos de personas',
    desc: 'Matriz de personas × documentos con la fecha del último vencimiento, coloreada por proximidad.',
    icon: Users,
  },
  {
    type: 'vehicles',
    title: 'Vencimientos de vehículos',
    desc: 'Matriz de vehículos × documentos con la fecha del último vencimiento, coloreada por proximidad.',
    icon: Car,
  },
] as const

// Fecha local en formato YYYY-MM-DD (sin desfasaje por UTC).
function toISO(date: Date) {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

function thisWeek() {
  const now = new Date()
  const day = (now.getDay() + 6) % 7 // 0 = lunes
  const monday = new Date(now)
  monday.setDate(now.getDate() - day)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return { from: toISO(monday), to: toISO(sunday) }
}

function thisMonth() {
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth(), 1)
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  return { from: toISO(first), to: toISO(last) }
}

interface DocOption {
  id: number
  name: string
}

// Multiselect con buscador y checkboxes. Vacío = todos los documentos.
function DocMultiSelect({
  options,
  selected,
  onChange,
}: {
  options: DocOption[]
  selected: number[]
  onChange: (ids: number[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.name.toLowerCase().includes(q))
  }, [options, query])

  function toggle(id: number) {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  }

  const label =
    selected.length === 0 ? 'Todos los documentos' : `${selected.length} documento${selected.length > 1 ? 's' : ''}`

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-64 items-center justify-between rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className={cn('truncate', selected.length === 0 && 'text-muted-foreground')}>{label}</span>
        <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-72 rounded-md border bg-popover p-1 shadow-md">
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar…"
            className="mb-1 h-8"
          />
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="mb-1 flex w-full items-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-accent"
            >
              <X className="size-3" /> Limpiar selección
            </button>
          )}
          <div className="max-h-60 overflow-y-auto">
            {filtered.length === 0 && <p className="px-2 py-1.5 text-sm text-muted-foreground">Sin resultados</p>}
            {filtered.map((o) => {
              const checked = selected.includes(o.id)
              return (
                <button
                  type="button"
                  key={o.id}
                  onClick={() => toggle(o.id)}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                >
                  <span
                    className={cn(
                      'flex size-4 shrink-0 items-center justify-center rounded border',
                      checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
                    )}
                  >
                    {checked && <Check className="size-3" />}
                  </span>
                  <span className="truncate">{o.name}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function ReportCard({ type, title, desc, icon: Icon }: (typeof REPORTS)[number]) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [docIds, setDocIds] = useState<number[]>([])
  const [includeNonExpiring, setIncludeNonExpiring] = useState(false)

  const { data: allDocs } = useDocumentOptions(type)
  // Sin el checkbox, el select sólo ofrece documentos que vencen (los únicos que aparecen).
  const options = useMemo(
    () => (allDocs ?? []).filter((d) => includeNonExpiring || d.expires).map((d) => ({ id: d.id, name: d.name })),
    [allDocs, includeNonExpiring],
  )

  // Si se apaga "incluir no vencen", descarta de la selección los docs que no vencen.
  useEffect(() => {
    if (includeNonExpiring || !allDocs) return
    const expiringIds = new Set(allDocs.filter((d) => d.expires).map((d) => d.id))
    setDocIds((ids) => ids.filter((id) => expiringIds.has(id)))
  }, [includeNonExpiring, allDocs])

  const params = new URLSearchParams({ type })
  if (from) params.set('start_date', from)
  if (to) params.set('end_date', to)
  if (includeNonExpiring) params.set('include_non_expiring', 'true')
  docIds.forEach((id) => params.append('document_ids[]', String(id)))
  const href = `/api/v1/reports/matriz?${params.toString()}`

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-background p-5">
      <div className="flex items-center gap-2">
        <Icon className="size-5 text-primary" />
        <h2 className="font-medium">{title}</h2>
      </div>
      <p className="flex-1 text-sm text-muted-foreground">{desc}</p>

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor={`${type}-from`}>Desde</Label>
          <Input id={`${type}-from`} type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${type}-to`}>Hasta</Label>
          <Input id={`${type}-to`} type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const { from: f, to: t } = thisWeek()
            setFrom(f)
            setTo(t)
          }}
        >
          Esta semana
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const { from: f, to: t } = thisMonth()
            setFrom(f)
            setTo(t)
          }}
        >
          Este mes
        </Button>
        {(from || to) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setFrom('')
              setTo('')
            }}
          >
            Limpiar
          </Button>
        )}
      </div>

      <div className="space-y-1">
        <Label>Documentos</Label>
        <DocMultiSelect options={options} selected={docIds} onChange={setDocIds} />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={includeNonExpiring}
          onChange={(e) => setIncludeNonExpiring(e.target.checked)}
          className="size-4 rounded border-input"
        />
        Incluir documentos que no vencen (muestra sólo “Cargado” / “No cargado”)
      </label>

      <p className="text-xs text-muted-foreground">
        Sin fechas se incluyen todos los vencimientos. Con un rango, sólo aparecen quienes vencen en esas fechas.
      </p>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-[#FF0000]" /> Vencido</span>
        <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-[#FF4500]" /> ≤15 días</span>
        <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-[#FFFF00]" /> ≤30 días</span>
        <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-[#32CD32]" /> Vigente</span>
      </div>

      <Button asChild className="self-start">
        <a href={href}>
          <Download className="size-4" /> Descargar Excel
        </a>
      </Button>
    </div>
  )
}

export function ReportsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Reportes</h1>
        <p className="text-sm text-muted-foreground">Descargá las matrices de vencimientos en Excel.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {REPORTS.map((report) => (
          <ReportCard key={report.type} {...report} />
        ))}
      </div>
    </div>
  )
}
