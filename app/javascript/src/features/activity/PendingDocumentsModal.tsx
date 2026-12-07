import { useEffect, useMemo, useState } from 'react'
import { FileWarning, CircleAlert, Upload, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { usePerson } from '@/features/people/usePeople'
import { useVehicle } from '@/features/vehicles/useVehicles'
import { useAssignmentsDocuments } from '@/features/assignments/useAssignmentsDocuments'
import { RenovationsModal } from '@/features/renovations/RenovationsModal'
import { useAuth } from '@/lib/auth'
import { PROCESS_STATUS_LABELS, type AssignatedType, type AssignmentDocument } from '@/types'

interface Props {
  type: AssignatedType
  id: number | null
  open: boolean
  onClose: () => void
}

// Qué documentos le faltan a una persona o un vehículo para cerrar el alta o
// la baja, con la opción de cargarlos ahí mismo.
//
// Los pendientes se piden al detalle (el listado no los trae: por fila sería un
// N+1). La carga se delega en RenovationsModal, que ya resuelve la sugerencia
// de fecha por días de validez y el bloqueo de Seguro y Patente.
//
// Los dos diálogos no se apilan: al elegir un documento este se oculta y vuelve
// al cerrar el de carga, con la lista ya actualizada.
export function PendingDocumentsModal({ type, id, open, onClose }: Props) {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'

  const targetId = open ? id : null
  const { data: person, isLoading: loadingPerson } = usePerson(type === 'Person' ? targetId : null)
  const { data: vehicle, isLoading: loadingVehicle } = useVehicle(type === 'Vehicle' ? targetId : null)

  const record = type === 'Person' ? person : vehicle
  const isLoading = type === 'Person' ? loadingPerson : loadingVehicle

  // Las asignaciones traen el AssignmentDocument completo que precisa el modal
  // de carga, así que no hace falta tocar el serializer de pendientes.
  const { data: assignments = [] } = useAssignmentsDocuments({ assignatedType: type, assignatedId: targetId })
  const assignmentByDocument = useMemo(
    () => new Map(assignments.map((a) => [a.document.id, a])),
    [assignments],
  )

  // Documento que se está cargando. Mientras hay uno, este modal se oculta.
  const [loadingDoc, setLoadingDoc] = useState<AssignmentDocument | null>(null)

  useEffect(() => {
    if (!open) setLoadingDoc(null)
  }, [open])

  const pending = record?.pending_documents ?? []
  const esAlta = record?.active ?? true
  const label = person
    ? `${person.fullname} (leg. ${person.file})`
    : vehicle
      ? [vehicle.code, vehicle.domain].filter(Boolean).join(' · ')
      : ''

  return (
    <>
      <Dialog open={open && loadingDoc === null} onOpenChange={(o) => !o && onClose()}>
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
              No quedan documentos pendientes. El estado ya se actualizó.
            </p>
          ) : (
            <ul className="divide-y rounded-md border">
              {pending.map((doc) => {
                const assignment = assignmentByDocument.get(doc.id)
                const puedeCargar = canEdit && assignment

                return (
                  <li key={doc.id}>
                    {puedeCargar ? (
                      <button
                        type="button"
                        onClick={() => setLoadingDoc(assignment)}
                        title="Cargar este documento"
                        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <FileWarning className="size-4 shrink-0 text-amber-600" />
                          <span className="truncate">{doc.name}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <Badge variant="outline">{doc.expires ? 'Vence' : 'Sin vencimiento'}</Badge>
                          <Upload className="size-4 text-primary" />
                          <ChevronRight className="size-4 text-muted-foreground" />
                        </span>
                      </button>
                    ) : (
                      <div className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <FileWarning className="size-4 shrink-0 text-amber-600" />
                          <span className="truncate">{doc.name}</span>
                        </span>
                        <Badge variant="outline" className="shrink-0">
                          {doc.expires ? 'Vence' : 'Sin vencimiento'}
                        </Badge>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          <p className="text-xs text-muted-foreground">
            {canEdit ? (
              <>
                Tocá un documento para cargarlo. {!esAlta && 'Son los que exige el motivo de la baja. '}Al completarlos,
                el estado pasa a {esAlta ? 'Activo' : 'Inactivo'} automáticamente.
              </>
            ) : (
              <>
                {!esAlta && 'Son los documentos que exige el motivo de la baja. '}Al completarlos, el estado pasa a{' '}
                {esAlta ? 'Activo' : 'Inactivo'} automáticamente.
              </>
            )}
          </p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Carga del vencimiento. Al cerrarse vuelve la lista de pendientes. */}
      <RenovationsModal
        assignmentDocument={loadingDoc}
        open={loadingDoc !== null}
        onClose={() => setLoadingDoc(null)}
        canEdit={canEdit}
      />
    </>
  )
}
