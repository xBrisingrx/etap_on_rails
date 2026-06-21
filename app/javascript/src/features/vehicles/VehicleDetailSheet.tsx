import { Pencil } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { Vehicle } from '@/types'
import { AssignedDocumentsList } from '@/features/assignments/AssignedDocumentsList'
import { ActivityHistoryList } from '@/features/activity/ActivityHistoryList'

interface Props {
  vehicle: Vehicle | null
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

export function VehicleDetailSheet({ vehicle, open, onClose, canEdit, onEdit }: Props) {
  const v = vehicle

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent>
        {v && (
          <>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                {v.code}
                <Badge variant={v.active ? 'default' : 'secondary'}>{v.active ? 'Activo' : 'Inactivo'}</Badge>
              </SheetTitle>
              <SheetDescription>
                {[v.vehicle_brand?.name, v.vehicle_model?.name].filter(Boolean).join(' ') || 'Vehículo'}
              </SheetDescription>
            </SheetHeader>

            {v.images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {v.images.map((img) => (
                  <a key={img.id} href={img.url} target="_blank" rel="noreferrer" title={img.filename}>
                    <img src={img.url} alt={img.filename} className="size-24 rounded object-cover" />
                  </a>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Dominio">{v.domain}</Field>
              <Field label="Tipo">{v.vehicle_type?.name}</Field>
              <Field label="Marca">{v.vehicle_brand?.name}</Field>
              <Field label="Modelo">{v.vehicle_model?.name}</Field>
              <Field label="Chasis">{v.chassis}</Field>
              <Field label="Motor">{v.engine}</Field>
              <Field label="Asientos">{v.seats}</Field>
              <Field label="Año">{v.year}</Field>
              <Field label="Ubicación">{v.vehicle_location?.name}</Field>
              <Field label="Empresa">{v.company?.name}</Field>
              <Field label="Observaciones" full>
                {v.observations && <p className="whitespace-pre-wrap">{v.observations}</p>}
              </Field>
            </div>

            <AssignedDocumentsList assignatedType="Vehicle" assignatedId={v.id} enabled={open} />

            <div className="space-y-3 border-t pt-4">
              <h3 className="text-sm font-medium">Histórico de altas y bajas</h3>
              <ActivityHistoryList scope="vehicles" id={open ? v.id : null} />
            </div>

            <SheetFooter>
              {canEdit && (
                <Button
                  onClick={() => {
                    onClose()
                    onEdit(v.id)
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
