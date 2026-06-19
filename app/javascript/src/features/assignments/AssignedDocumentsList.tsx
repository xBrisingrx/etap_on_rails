import { FileText } from 'lucide-react'
import type { AssignatedType } from '@/types'
import { useAssignmentsDocuments } from './useAssignmentsDocuments'
import { ExpirationBadge } from './ExpirationBadge'

interface Props {
  assignatedType: AssignatedType
  assignatedId: number | null
  // Sólo dispara el fetch cuando el panel está abierto.
  enabled: boolean
}

export function AssignedDocumentsList({ assignatedType, assignatedId, enabled }: Props) {
  const { data: documents = [], isLoading } = useAssignmentsDocuments({
    assignatedType,
    assignatedId: enabled ? assignatedId : null,
    active: 'true',
  })

  return (
    <div className="space-y-2 border-t pt-4">
      <h3 className="text-sm font-medium text-muted-foreground">Documentos asignados ({documents.length})</h3>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : documents.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin documentos asignados.</p>
      ) : (
        <ul className="space-y-1">
          {documents.map((ad) => {
            const file = ad.last_renovation?.files[0]
            return (
              <li key={ad.id} className="flex items-center gap-2 rounded border bg-muted/30 px-3 py-2 text-sm">
                <FileText className="size-4 shrink-0 text-muted-foreground" />
                {file ? (
                  <a href={file.url} target="_blank" rel="noreferrer" className="font-medium hover:underline" title={file.filename}>
                    {ad.document.name}
                  </a>
                ) : (
                  <span className="font-medium">{ad.document.name}</span>
                )}
                <span className="ml-auto whitespace-nowrap">
                  <ExpirationBadge ad={ad} />
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
