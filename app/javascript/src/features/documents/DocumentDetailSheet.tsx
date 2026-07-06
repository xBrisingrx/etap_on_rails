import { Pencil } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { Document } from '@/types'
import { useDocument } from './useDocuments'

interface Props {
  document: Document | null
  open: boolean
  onClose: () => void
  canEdit: boolean
  onEdit: (id: number) => void
}

// Una fila etiqueta/valor. Los textos largos ocupan ancho completo.
function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm">{children || '—'}</div>
    </div>
  )
}

export function DocumentDetailSheet({ document, open, onClose, canEdit, onEdit }: Props) {
  // El detalle (con perfiles) viene del show; mientras carga usamos el objeto de la lista.
  const { data: detail } = useDocument(open ? (document?.id ?? null) : null)
  const d = detail ?? document

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent>
        {d && (
          <>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                {d.name}
                <Badge variant={d.active ? 'default' : 'secondary'}>{d.active ? 'Activo' : 'Inactivo'}</Badge>
              </SheetTitle>
              <SheetDescription>Documento de {d.d_type === 'people' ? 'personas' : 'vehículos'}</SheetDescription>
            </SheetHeader>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Categoría">{d.document_category?.name}</Field>
              <Field label="¿Vence?">
                <Badge variant={d.expires ? 'default' : 'secondary'}>{d.expires ? 'Sí' : 'No'}</Badge>
              </Field>

              {d.expires && (
                <>
                  <Field label="Tipo de vencimiento">{d.expiration_type?.name}</Field>
                  <Field label="Validez">{d.days_of_validity != null ? `${d.days_of_validity} días` : null}</Field>
                </>
              )}

              <Field label="Resumen mensual">{d.monthly_summary ? 'Sí' : 'No'}</Field>
              <Field label="Aplica a todos">
                <Badge variant={d.applies_to_all ? 'default' : 'secondary'}>{d.applies_to_all ? 'Sí' : 'No'}</Badge>
              </Field>
              <Field label="Vigencia">
                {d.start_date || d.end_date ? `${d.start_date ?? '—'} → ${d.end_date ?? '—'}` : null}
              </Field>

              <Field label="Descripción" full>
                {d.description && <p className="whitespace-pre-wrap">{d.description}</p>}
              </Field>
              <Field label="Observaciones" full>
                {d.observations && <p className="whitespace-pre-wrap">{d.observations}</p>}
              </Field>
              <Field label="Metodología de renovación" full>
                {d.renewal_methodology && <p className="whitespace-pre-wrap">{d.renewal_methodology}</p>}
              </Field>
            </div>

            <div className="space-y-2 border-t pt-4">
              <h3 className="text-sm font-medium">
                Perfiles{d.profiles ? ` (${d.profiles.length})` : ''}
              </h3>
              {d.profiles === undefined ? (
                <p className="text-sm text-muted-foreground">Cargando…</p>
              ) : d.profiles.length === 0 ? (
                <p className="text-sm text-muted-foreground">No está asignado a ningún perfil.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {d.profiles.map((p) => (
                    <Badge key={p.id} variant="secondary">
                      {p.name}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <SheetFooter>
              {canEdit && (
                <Button
                  onClick={() => {
                    onClose()
                    onEdit(d.id)
                  }}
                >
                  <Pencil className="size-4" /> Editar
                </Button>
              )}
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
