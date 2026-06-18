import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Combobox } from '@/components/ui/combobox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/lib/auth'
import type { AssignatedType, DType } from '@/types'
import { useAssignatedOptions } from '@/features/assignments/useAssignated'
import { useDocumentOptions } from '@/features/documents/useDocuments'
import {
  useAssignmentsDocuments,
  useAddAssignmentDocument,
  useDisableAssignmentDocument,
} from '@/features/assignments/useAssignmentsDocuments'

interface Props {
  assignatedType: AssignatedType
  dType: DType
}

export function AssignDocumentsPage({ assignatedType, dType }: Props) {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'
  const who = assignatedType === 'Person' ? 'persona' : 'vehículo'

  const [target, setTarget] = useState<number | ''>('')
  const [documentId, setDocumentId] = useState<number | ''>('')
  const [startDate, setStartDate] = useState('')

  const { data: targetOptions = [] } = useAssignatedOptions(assignatedType)
  const { data: documents = [] } = useDocumentOptions(dType)
  const { data: assignments = [], isLoading } = useAssignmentsDocuments({
    assignatedType,
    assignatedId: target || null,
  })
  const addDoc = useAddAssignmentDocument()
  const disableDoc = useDisableAssignmentDocument()

  // Documentos disponibles para asignar manualmente: los que el registro aún no tiene activos.
  const assignedIds = new Set(assignments.map((a) => a.document.id))
  const documentOptions = documents.filter((d) => !assignedIds.has(d.id)).map((d) => ({ value: d.id, label: d.name }))

  function onAdd() {
    if (!target || !documentId) return
    addDoc.mutate(
      { assignatedType, assignatedId: Number(target), document_id: Number(documentId), start_date: startDate || undefined },
      {
        onSuccess: (ad) => {
          toast.success('Documento asignado', { description: ad.document.name })
          setDocumentId('')
          setStartDate('')
        },
        onError: (err: any) => toast.error((err.response?.data?.errors ?? ['No se pudo asignar']).join(' · ')),
      },
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Asignar documentos</h1>
        <p className="text-sm text-muted-foreground">
          Documentación de cada {who}: la que viene por sus perfiles y la asignada manualmente.
        </p>
      </div>

      <div className="max-w-xl space-y-2">
        <Label>Seleccioná {assignatedType === 'Person' ? 'una persona' : 'un vehículo'}</Label>
        <Combobox
          options={targetOptions}
          value={target}
          onChange={(v) => setTarget(Number(v))}
          placeholder={`Elegí ${who}…`}
          searchPlaceholder={`Buscar ${who}…`}
        />
      </div>

      {target !== '' && (
        <div className="rounded-lg border bg-background">
          {canEdit && (
            <div className="flex flex-wrap items-end gap-2 border-b p-3">
              <div className="min-w-[260px] flex-1">
                <Label className="mb-1 block text-xs text-muted-foreground">Documento (asignación manual)</Label>
                <Combobox
                  options={documentOptions}
                  value={documentId}
                  onChange={(v) => setDocumentId(Number(v))}
                  placeholder="Elegí un documento"
                  searchPlaceholder="Buscar documento…"
                  emptyText="Sin documentos disponibles"
                />
              </div>
              <div>
                <Label className="mb-1 block text-xs text-muted-foreground">Inicio</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-40" />
              </div>
              <Button onClick={onAdd} disabled={!documentId || addDoc.isPending}>
                <Plus className="size-4" /> Asignar documento
              </Button>
            </div>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Documento</TableHead>
                <TableHead className="text-center">¿Vence?</TableHead>
                <TableHead>Origen</TableHead>
                <TableHead>Inicio</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    Cargando…
                  </TableCell>
                </TableRow>
              ) : assignments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    Sin documentos asignados.
                  </TableCell>
                </TableRow>
              ) : (
                assignments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.document.name}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={a.document.expires ? 'default' : 'secondary'}>
                        {a.document.expires ? 'Sí' : 'No'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{a.custom ? 'Manual' : 'Por perfil'}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{a.start_date || '—'}</TableCell>
                    <TableCell className="text-right">
                      {canEdit && (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Quitar documento"
                          onClick={() => {
                            if (!confirm(`¿Quitar el documento ${a.document.name}?`)) return
                            disableDoc.mutate(
                              { id: a.id },
                              {
                                onSuccess: () => toast.success('Documento quitado', { description: a.document.name }),
                                onError: () => toast.error('No se pudo quitar'),
                              },
                            )
                          }}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
