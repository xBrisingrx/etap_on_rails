import { useMemo, useState } from 'react'
import { Plus, Trash2, FileBadge } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Combobox } from '@/components/ui/combobox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useDocumentOptions } from '@/features/documents/useDocuments'
import { useReasonDocuments, useAddReasonDocument, useRemoveReasonDocument } from './useReasonDocuments'
import type { ActivityReason, DType } from '@/types'

interface Props {
  reason: ActivityReason | null
  dType: DType
  open: boolean
  onClose: () => void
  canEdit: boolean
}

// Documentos que exige un motivo de baja. Al dar de baja con este motivo, el
// registro queda "en proceso" hasta tenerlos al día.
export function ReasonDocumentsModal({ reason, dType, open, onClose, canEdit }: Props) {
  const reasonId = open ? (reason?.id ?? null) : null
  const { data: asociados = [], isLoading } = useReasonDocuments(reasonId)
  const { data: documentos = [] } = useDocumentOptions(open ? dType : undefined)
  const addDocument = useAddReasonDocument()
  const removeDocument = useRemoveReasonDocument()

  const [documentId, setDocumentId] = useState<number | ''>('')

  // No ofrecemos los que ya están asociados.
  const disponibles = useMemo(() => {
    const yaEstan = new Set(asociados.map((a) => a.document.id))
    return documentos.filter((d) => !yaEstan.has(d.id))
  }, [documentos, asociados])

  function onAdd() {
    if (!reason || !documentId) return
    addDocument.mutate(
      { reasonId: reason.id, document_id: Number(documentId) },
      {
        onSuccess: () => {
          toast.success('Documento asociado')
          setDocumentId('')
        },
        onError: (err: any) => toast.error((err.response?.data?.errors ?? ['No se pudo asociar']).join(' · ')),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileBadge className="size-5 text-primary" /> Documentos del motivo
          </DialogTitle>
          <DialogDescription>
            {reason?.reason} — al dar de baja con este motivo se exigen estos documentos. Si falta alguno, el registro
            queda “inactivo en proceso” hasta completarlos.
          </DialogDescription>
        </DialogHeader>

        {canEdit && (
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Combobox
                options={disponibles.map((d) => ({ value: d.id, label: d.name }))}
                value={documentId}
                onChange={(v) => setDocumentId(v as number | '')}
                placeholder="Elegí un documento…"
              />
            </div>
            <Button type="button" onClick={onAdd} disabled={!documentId || addDocument.isPending}>
              <Plus className="size-4" /> Asociar
            </Button>
          </div>
        )}

        {isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Cargando…</p>
        ) : asociados.length === 0 ? (
          <p className="rounded-md border border-dashed py-6 text-center text-sm text-muted-foreground">
            Sin documentos asociados. Una baja con este motivo se completa de inmediato.
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {asociados.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                <span className="min-w-0 truncate font-medium">{a.document.name}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <Badge variant="outline">{a.document.expires ? 'Vence' : 'Sin vencimiento'}</Badge>
                  {canEdit && (
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Quitar del motivo"
                      onClick={() => {
                        if (!reason || !confirm(`¿Quitar "${a.document.name}" de este motivo?`)) return
                        removeDocument.mutate(
                          { reasonId: reason.id, id: a.id },
                          { onSuccess: () => toast.success('Documento quitado') },
                        )
                      }}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
