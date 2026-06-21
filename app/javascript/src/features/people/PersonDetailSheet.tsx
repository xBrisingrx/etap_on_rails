import { Pencil, FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { FileInfo, Person } from '@/types'
import { AssignedDocumentsList } from '@/features/assignments/AssignedDocumentsList'
import { ActivityHistoryList } from '@/features/activity/ActivityHistoryList'
import { usePerson } from './usePeople'

interface Props {
  person: Person | null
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

// Link de descarga de un adjunto, o "Sin archivo".
function FileLink({ label, file }: { label: string; file?: FileInfo | null }) {
  return (
    <div className="space-y-1">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      {file ? (
        <a
          href={file.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 truncate text-sm text-primary hover:underline"
          title={file.filename}
        >
          <FileText className="size-3.5 shrink-0" /> {file.filename}
        </a>
      ) : (
        <p className="text-sm text-muted-foreground">Sin archivo</p>
      )}
    </div>
  )
}

export function PersonDetailSheet({ person, open, onClose, canEdit, onEdit }: Props) {
  // El detalle (con archivos) viene del show; mientras carga usamos el objeto de la lista.
  const { data: detail } = usePerson(open ? (person?.id ?? null) : null)
  const p = detail ?? person

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent>
        {p && (
          <>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                {p.fullname}
                <Badge variant={p.active ? 'default' : 'secondary'}>{p.active ? 'Activa' : 'Inactiva'}</Badge>
              </SheetTitle>
              <SheetDescription>Legajo {p.file}</SheetDescription>
            </SheetHeader>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="DNI">{p.dni}</Field>
              <Field label="CUIL">{p.cuil}</Field>
              <Field label="N° de trámite">{p.tramit_number}</Field>
              <Field label="Empresa">{p.company?.name}</Field>
              <Field label="Email">{p.email}</Field>
              <Field label="Teléfono">{p.phone}</Field>
              <Field label="Nacimiento">{p.birth_date}</Field>
              <Field label="Nacionalidad">{p.nationality}</Field>
              <Field label="Inicio de actividad">{p.start_activity}</Field>
              <Field label="Dirección" full>
                {p.direction}
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-3">
              <FileLink label="DNI" file={p.dni_file} />
              <FileLink label="CUIL" file={p.cuil_file} />
              <FileLink label="Inicio de actividad" file={p.start_activity_file} />
            </div>

            <AssignedDocumentsList assignatedType="Person" assignatedId={p.id} enabled={open} />

            <div className="space-y-3 border-t pt-4">
              <h3 className="text-sm font-medium">Histórico de altas y bajas</h3>
              <ActivityHistoryList scope="people" id={open ? p.id : null} />
            </div>

            <SheetFooter>
              {canEdit && (
                <Button
                  onClick={() => {
                    onClose()
                    onEdit(p.id)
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
