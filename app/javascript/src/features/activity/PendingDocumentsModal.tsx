import { FileWarning, CircleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { usePerson } from '@/features/people/usePeople'
import { useVehicle } from '@/features/vehicles/useVehicles'
import { PROCESS_STATUS_LABELS, type AssignatedType } from '@/types'

interface Props {
  type: AssignatedType
  id: number | null
  open: boolean
  onClose: () => void
}

// Qué documentos le faltan a una persona o un vehículo para cerrar el alta o
// la baja. Los pendientes se piden al detalle: el listado no los trae porque
// calcularlos por fila sería un N+1.
//
// Se llaman los dos hooks y se deshabilita el que no corresponde, igual que
// hace VencimientosPage.
export function PendingDocumentsModal({ type, id, open, onClose }: Props) {
  const targetId = open ? id : null
  const { data: person, isLoading: loadingPerson } = usePerson(type === 'Person' ? targetId : null)
  const { data: vehicle, isLoading: loadingVehicle } = useVehicle(type === 'Vehicle' ? targetId : null)

  const record = type === 'Person' ? person : vehicle
  const isLoading = type === 'Person' ? loadingPerson : loadingVehicle

  const pending = record?.pending_documents ?? []
  const esAlta = record?.active ?? true
  const label = person
    ? `${person.fullname} (leg. ${person.file})`
    : vehicle
      ? [vehicle.code, vehicle.domain].filter(Boolean).join(' · ')
      : ''

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CircleAlert className="size-5 text-amber-600" />
            {record ? PROCESS_STATUS_LABELS[record.status] : 'Documentos pendientes'}
          </DialogTitle>
          <DialogDescription>
            {record && (
              <>
                {label} — falta documentación para completar {esAlta ? 'el alta' : 'la baja'}.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Cargando…</p>
        ) : pending.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No quedan documentos pendientes. El estado se actualiza al recargar.
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {pending.map((doc) => (
              <li key={doc.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <FileWarning className="size-4 shrink-0 text-amber-600" />
                  <span className="truncate">{doc.name}</span>
                </span>
                <Badge variant="outline" className="shrink-0">
                  {doc.expires ? 'Vence' : 'Sin vencimiento'}
                </Badge>
              </li>
            ))}
          </ul>
        )}

        <p className="text-xs text-muted-foreground">
          {esAlta ? (
            <>
              Cargá el vencimiento de cada documento desde Vencimientos →{' '}
              {type === 'Person' ? 'Personas' : 'Vehículos'}.
            </>
          ) : (
            <>
              Son los documentos que exige el motivo de la baja. Cargalos desde Vencimientos →{' '}
              {type === 'Person' ? 'Personas' : 'Vehículos'}; el registro aparece en la lista como “baja en proceso”.
            </>
          )}{' '}
          Al completarlos, el estado pasa a {esAlta ? 'Activo' : 'Inactivo'} automáticamente.
        </p>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
