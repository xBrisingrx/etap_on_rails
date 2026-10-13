import { useEffect, useMemo, useState } from 'react'
import { Receipt, Upload, Paperclip, X, FileText, Trash2, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/lib/auth'
import { formatDate } from '@/lib/utils'
import {
  useBatchDocuments,
  useBatchTargets,
  useRenovationBatches,
  useCreateRenovationBatch,
  useDisableRenovationBatch,
} from '@/features/renovation_batches/useRenovationBatches'

// Suma días a "YYYY-MM-DD" en UTC para no sufrir corrimientos de zona.
function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + days)
  return dt.toISOString().slice(0, 10)
}

export function PatentePage() {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'

  const { data: documents = [], isLoading: loadingDocs } = useBatchDocuments()
  const [documentId, setDocumentId] = useState<number | null>(null)

  // Hoy sólo Patente está marcada; si marcan otra, aparece el selector.
  useEffect(() => {
    if (documentId === null && documents.length > 0) setDocumentId(documents[0].id)
  }, [documents, documentId])

  const document = documents.find((d) => d.id === documentId) ?? null
  const { data: targets = [], isLoading: loadingTargets } = useBatchTargets(documentId)
  const { data: batches = [] } = useRenovationBatches(documentId)
  const createBatch = useCreateRenovationBatch()
  const disableBatch = useDisableRenovationBatch()

  const [renovationDate, setRenovationDate] = useState('')
  const [expirationDate, setExpirationDate] = useState('')
  const [receiptNumber, setReceiptNumber] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [search, setSearch] = useState('')

  // Al elegir la fecha de pago, sugiere el vencimiento con los días de validez
  // del documento (hoy 30: mensual). Si lo cambian en Documentos, esto acompaña.
  function onRenovationDateChange(value: string) {
    setRenovationDate(value)
    if (value && document?.expires && document.days_of_validity) {
      setExpirationDate(addDays(value, document.days_of_validity))
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return targets
    return targets.filter((t) =>
      [t.code, t.domain, t.model, t.location].some((f) => f?.toLowerCase().includes(q)),
    )
  }, [targets, search])

  // Tildar/destildar aplica sobre lo que está filtrado, no sobre los 515.
  const filteredIds = filtered.map((t) => t.id)
  const allFilteredSelected = filteredIds.length > 0 && filteredIds.every((id) => selected.has(id))

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleFiltered() {
    setSelected((prev) => {
      const next = new Set(prev)
      if (allFilteredSelected) filteredIds.forEach((id) => next.delete(id))
      else filteredIds.forEach((id) => next.add(id))
      return next
    })
  }

  function resetForm() {
    setRenovationDate('')
    setExpirationDate('')
    setReceiptNumber('')
    setFiles([])
    setSelected(new Set())
    setSearch('')
  }

  async function onSubmit() {
    if (!documentId) return
    if (!renovationDate || (document?.expires && !expirationDate)) {
      toast.error('Completá la fecha de pago y la de vencimiento.')
      return
    }
    if (selected.size === 0) {
      toast.error('Seleccioná al menos un vehículo.')
      return
    }
    try {
      const res = await createBatch.mutateAsync({
        documentId,
        renovation_date: renovationDate,
        expiration_date: expirationDate,
        receipt_number: receiptNumber || undefined,
        files,
        assignated_ids: [...selected],
      })
      toast.success('Carga registrada', {
        description: `Se generaron ${res.meta.renovations} vencimiento(s).`,
      })
      resetForm()
    } catch (err: any) {
      toast.error((err.response?.data?.errors ?? ['No se pudo registrar la carga']).join(' · '))
    }
  }

  if (loadingDocs) return <p className="text-sm text-muted-foreground">Cargando…</p>

  if (documents.length === 0) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Patente</h1>
        <div className="rounded-lg border bg-background p-6 text-sm text-muted-foreground">
          No hay documentos configurados para carga en lote. Marcá el documento desde Vehículos → Documentos.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            <Receipt className="size-6 text-primary" /> Patente
          </h1>
          <p className="text-sm text-muted-foreground">
            Cargá el pago una vez y elegí a qué vehículos se le aplica. Cada uno recibe su vencimiento.
          </p>
        </div>
        {/* Sólo si hay más de un documento marcado para carga en lote. */}
        {documents.length > 1 && (
          <select
            value={documentId ?? ''}
            onChange={(e) => {
              setDocumentId(Number(e.target.value))
              resetForm()
            }}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {canEdit && (
        <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
          {/* ----- Datos de la carga ----- */}
          <div className="space-y-3 rounded-lg border bg-background p-4">
            <h2 className="text-sm font-medium">Datos del pago</h2>

            <div className="space-y-1">
              <Label htmlFor="receipt">Número de comprobante</Label>
              <Input
                id="receipt"
                placeholder="Opcional"
                value={receiptNumber}
                onChange={(e) => setReceiptNumber(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="renovation_date">Fecha de pago *</Label>
              <Input
                id="renovation_date"
                type="date"
                value={renovationDate}
                onChange={(e) => onRenovationDateChange(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="expiration_date">Vence *</Label>
              <Input
                id="expiration_date"
                type="date"
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
              />
              {!!document?.days_of_validity && (
                <p className="text-xs text-muted-foreground">
                  Se sugiere a +{document.days_of_validity} días; podés ajustarla.
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label>Comprobante</Label>
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground hover:bg-accent">
                <Upload className="size-4" /> Adjuntar archivos
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    setFiles((prev) => [...prev, ...Array.from(e.target.files ?? [])])
                    e.target.value = ''
                  }}
                />
              </label>
              <div className="flex flex-wrap gap-1 pt-1">
                {files.map((f, i) => (
                  <Badge key={i} variant="secondary" className="gap-1 font-normal">
                    <Paperclip className="size-3" /> {f.name}
                    <button type="button" onClick={() => setFiles((p) => p.filter((_, idx) => idx !== i))}>
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>

            <Button onClick={onSubmit} disabled={createBatch.isPending} className="w-full">
              {createBatch.isPending ? 'Cargando…' : `Cargar a ${selected.size} vehículo(s)`}
            </Button>
          </div>

          {/* ----- Selección de vehículos ----- */}
          <div className="space-y-2 rounded-lg border bg-background p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium">
                Vehículos ({selected.size} de {targets.length} seleccionados)
              </h2>
              {filteredIds.length > 0 && (
                <button type="button" className="text-xs text-primary hover:underline" onClick={toggleFiltered}>
                  {allFilteredSelected ? 'Destildar' : 'Tildar'} {search ? 'los filtrados' : 'todos'}
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por código, dominio, modelo o ubicación"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>

            <div className="max-h-96 overflow-y-auto rounded-md border">
              {loadingTargets ? (
                <p className="p-3 text-sm text-muted-foreground">Cargando vehículos…</p>
              ) : targets.length === 0 ? (
                <p className="p-3 text-sm text-muted-foreground">
                  Ningún vehículo activo tiene {document?.name} asignado. Asigná el documento primero.
                </p>
              ) : filtered.length === 0 ? (
                <p className="p-3 text-sm text-muted-foreground">Sin resultados para “{search}”.</p>
              ) : (
                filtered.map((t) => (
                  <label
                    key={t.id}
                    className="flex cursor-pointer items-center gap-3 border-b px-3 py-2 text-sm last:border-0 hover:bg-accent"
                  >
                    <input type="checkbox" checked={selected.has(t.id)} onChange={() => toggle(t.id)} />
                    <span className="font-medium">{t.code}</span>
                    <span className="text-muted-foreground">
                      {t.domain ?? '—'}
                      {t.model ? ` · ${t.model}` : ''}
                    </span>
                    {t.location && <span className="ml-auto text-xs text-muted-foreground">{t.location}</span>}
                  </label>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ----- Historial de cargas ----- */}
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Cargas registradas</h2>
        <div className="rounded-lg border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Comprobante</TableHead>
                <TableHead>Pago</TableHead>
                <TableHead>Vence</TableHead>
                <TableHead className="text-right">Vehículos</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-24 text-right">Archivos</TableHead>
                {canEdit && <TableHead className="w-12" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {batches.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={canEdit ? 7 : 6} className="py-6 text-center text-sm text-muted-foreground">
                    Sin cargas registradas.
                  </TableCell>
                </TableRow>
              ) : (
                batches.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium">{b.receipt_number || 's/n'}</TableCell>
                    <TableCell>{b.renovation_date ? formatDate(b.renovation_date) : '—'}</TableCell>
                    <TableCell>
                      {b.expiration_date ? <Badge variant="outline">{formatDate(b.expiration_date)}</Badge> : '—'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{b.renovations_count}</TableCell>
                    <TableCell>
                      {b.active ? (
                        <Badge>Activa</Badge>
                      ) : (
                        <Badge variant="secondary">Dada de baja</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {b.files.map((f) => (
                        <Button key={f.id} asChild size="icon" variant="ghost" title={f.filename}>
                          <a href={f.url} target="_blank" rel="noreferrer">
                            <FileText className="size-4 text-primary" />
                          </a>
                        </Button>
                      ))}
                    </TableCell>
                    {canEdit && (
                      <TableCell className="text-right">
                        {b.active && (
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Dar de baja la carga y sus vencimientos"
                            onClick={() => {
                              if (!confirm(`¿Dar de baja esta carga y los ${b.renovations_count} vencimientos que generó?`)) return
                              disableBatch.mutate(b.id, { onSuccess: () => toast.success('Carga dada de baja') })
                            }}
                          >
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}
