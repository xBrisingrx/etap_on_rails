import { useEffect, useState } from 'react'
import { Plus, Trash2, Paperclip, Upload, X, FileText, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'
import type { AssignmentDocument } from '@/types'
import { useRenovations, useAddRenovation, useDisableRenovation } from './useRenovations'

interface Props {
  assignmentDocument: AssignmentDocument | null
  open: boolean
  onClose: () => void
  canEdit: boolean
}

// Suma días a una fecha "YYYY-MM-DD" en UTC para evitar corrimientos por zona horaria.
function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + days)
  return dt.toISOString().slice(0, 10)
}

export function RenovationsModal({ assignmentDocument, open, onClose, canEdit }: Props) {
  const adId = assignmentDocument?.id ?? null
  const expires = assignmentDocument?.document.expires ?? false
  const daysOfValidity = assignmentDocument?.document.days_of_validity ?? null
  // Documentos que se cargan desde su propio módulo: acá son sólo lectura.
  const requiresInsurer = assignmentDocument?.document.requires_insurer ?? false
  const batchLoaded = assignmentDocument?.document.batch_loaded ?? false
  const managedElsewhere = requiresInsurer || batchLoaded

  const managedNotice = requiresInsurer
    ? {
        title: 'El Seguro se carga desde la póliza',
        body: 'Andá a Vehículos → Aseguradoras, abrí la aseguradora y cargá la póliza. El vencimiento se registra automáticamente en todos los vehículos de su flota.',
      }
    : {
        title: `${assignmentDocument?.document.name} se carga en lote`,
        body: 'Andá a Vehículos → Patente, cargá el pago una vez y elegí a qué vehículos se aplica.',
      }

  const { data: renovations = [], isLoading } = useRenovations(open ? adId : null)
  const addRenovation = useAddRenovation()
  const disableRenovation = useDisableRenovation()

  const [renovationDate, setRenovationDate] = useState('')
  const [expirationDate, setExpirationDate] = useState('')
  const [comment, setComment] = useState('')
  const [files, setFiles] = useState<File[]>([])

  useEffect(() => {
    if (!open) return
    setRenovationDate('')
    setExpirationDate('')
    setComment('')
    setFiles([])
  }, [open])

  // Al elegir la fecha de renovación, sugiere la de vencimiento (renovación + días de validez).
  function onRenovationDateChange(value: string) {
    setRenovationDate(value)
    if (value && expires && daysOfValidity) {
      setExpirationDate(addDays(value, daysOfValidity))
    }
  }

  function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    setFiles((prev) => [...prev, ...Array.from(e.target.files ?? [])])
    e.target.value = ''
  }

  function onSubmit() {
    if (!adId) return
    if (expires && (!renovationDate || !expirationDate)) {
      toast.error('Este documento vence: ingresá fecha de renovación y de vencimiento.')
      return
    }
    addRenovation.mutate(
      {
        assignmentsDocumentId: adId,
        renovation_date: renovationDate || undefined,
        expiration_date: expirationDate || undefined,
        comment: comment || undefined,
        files,
      },
      {
        onSuccess: () => {
          toast.success('Vencimiento registrado')
          setRenovationDate('')
          setExpirationDate('')
          setComment('')
          setFiles([])
        },
        onError: (err: any) => toast.error((err.response?.data?.errors ?? ['No se pudo registrar']).join(' · ')),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Vencimientos · {assignmentDocument?.document.name}</DialogTitle>
          <DialogDescription>
            {managedElsewhere
              ? 'Historial de vigencias. Se cargan desde el módulo correspondiente.'
              : expires
                ? 'Registrá renovaciones con su fecha de vencimiento y archivos.'
                : 'Este documento no vence; podés adjuntar archivos.'}
          </DialogDescription>
        </DialogHeader>

        {/* Estos documentos no se cargan acá: se propagan desde su módulo. */}
        {managedElsewhere && (
          <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            <div>
              <p className="font-medium">{managedNotice.title}</p>
              <p className="text-muted-foreground">{managedNotice.body}</p>
            </div>
          </div>
        )}

        {/* ----- Alta de vencimiento ----- */}
        {canEdit && !managedElsewhere && (
          <div className="space-y-3 rounded-lg border p-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="renovation_date">Fecha de renovación{expires && ' *'}</Label>
                <Input id="renovation_date" type="date" value={renovationDate} onChange={(e) => onRenovationDateChange(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="expiration_date">Fecha de vencimiento{expires && ' *'}</Label>
                <Input id="expiration_date" type="date" value={expirationDate} onChange={(e) => setExpirationDate(e.target.value)} />
                {expires && !!daysOfValidity && (
                  <p className="text-xs text-muted-foreground">Se calcula automáticamente (+{daysOfValidity} días); podés ajustarla.</p>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="comment">Comentario</Label>
              <Input id="comment" value={comment} onChange={(e) => setComment(e.target.value)} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground hover:bg-accent">
                <Upload className="size-4" /> Adjuntar archivos
                <input type="file" multiple className="hidden" onChange={onPickFiles} />
              </label>
              {files.map((f, i) => (
                <Badge key={i} variant="secondary" className="gap-1 font-normal">
                  <Paperclip className="size-3" /> {f.name}
                  <button type="button" onClick={() => setFiles((p) => p.filter((_, idx) => idx !== i))}>
                    <X className="size-3" />
                  </button>
                </Badge>
              ))}
            </div>

            <Button type="button" onClick={onSubmit} disabled={addRenovation.isPending}>
              <Plus className="size-4" /> Registrar vencimiento
            </Button>
          </div>
        )}

        {/* ----- Lista de vencimientos ----- */}
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">Vencimientos cargados</h3>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Cargando…</p>
          ) : renovations.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin vencimientos registrados.</p>
          ) : (
            renovations.map((r) => {
              // El archivo puede estar en la renovación, en la póliza que la generó
              // (Seguro) o en la carga en lote (Patente).
              const attachments = [...r.files, ...(r.poliza?.files ?? []), ...(r.renovation_batch?.files ?? [])]
              return (
                <div key={r.id} className="flex items-start justify-between gap-3 rounded border bg-muted/30 px-3 py-2">
                  <div className="space-y-1 text-sm">
                    <div>
                      <span className="text-muted-foreground">Renovación: </span>
                      <span className="font-medium">{r.renovation_date ? formatDate(r.renovation_date) : '—'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">Vencimiento: </span>
                      {r.expiration_date ? <Badge>{formatDate(r.expiration_date)}</Badge> : <span className="font-medium">—</span>}
                    </div>
                    {r.comment && <div>{r.comment}</div>}
                    {r.poliza && (
                      <div className="text-xs text-muted-foreground">
                        Póliza {r.poliza.number || 's/n'}
                        {r.poliza.aseguradora && ` · ${r.poliza.aseguradora}`}
                      </div>
                    )}
                    {r.renovation_batch && (
                      <div className="text-xs text-muted-foreground">
                        Comprobante {r.renovation_batch.receipt_number || 's/n'}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {attachments.map((f) => (
                      <Button key={f.id} asChild size="icon" variant="ghost" title={`Ver archivo: ${f.filename}`}>
                        <a href={f.url} target="_blank" rel="noreferrer">
                          <FileText className="size-4 text-primary" />
                        </a>
                      </Button>
                    ))}
                    {canEdit && (
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Eliminar vencimiento"
                        onClick={() => {
                          if (!adId || !confirm('¿Eliminar este vencimiento?')) return
                          disableRenovation.mutate(
                            { assignmentsDocumentId: adId, id: r.id },
                            { onSuccess: () => toast.success('Vencimiento eliminado') },
                          )
                        }}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
