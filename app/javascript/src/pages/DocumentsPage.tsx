import { useState } from 'react'
import { Pencil, Plus, Search, Trash2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DocumentFormModal } from '@/features/documents/DocumentFormModal'
import { DocumentDetailSheet } from '@/features/documents/DocumentDetailSheet'
import { useDocuments, useDisableDocument, useEnableDocument } from '@/features/documents/useDocuments'
import { useAuth } from '@/lib/auth'
import type { DType, Document } from '@/types'

export function DocumentsPage({ dType = 'people' }: { dType?: DType }) {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'

  const [q, setQ] = useState('')
  const [active, setActive] = useState('all')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [detailDoc, setDetailDoc] = useState<Document | null>(null)

  const { data, isLoading } = useDocuments({ q, active, d_type: dType, page, per_page: perPage })
  const disableDocument = useDisableDocument()
  const enableDocument = useEnableDocument()

  function openNew() {
    setEditingId(null)
    setModalOpen(true)
  }
  function openEdit(id: number) {
    setEditingId(id)
    setModalOpen(true)
  }

  const total = data?.meta?.count ?? 0
  const totalPages = data?.meta?.last ?? data?.meta?.pages ?? 1

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Documentos</h1>
          <p className="text-sm text-muted-foreground">Administrá los documentos del sistema.</p>
        </div>
        {canEdit && (
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nuevo documento
          </Button>
        )}
      </div>

      <div className="rounded-lg border bg-background">
        <div className="flex items-center gap-2 border-b p-3">
          <Search className="size-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre o descripción…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
            className="max-w-sm border-0 shadow-none focus-visible:ring-0"
          />
          <div className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            <select
              value={active}
              onChange={(e) => {
                setActive(e.target.value)
                setPage(1)
              }}
              className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="true">Activos</option>
              <option value="false">Inactivos</option>
              <option value="all">Todos</option>
            </select>
            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value))
                setPage(1)
              }}
              className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            >
              {[10, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n} / pág
                </option>
              ))}
            </select>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead className="text-center">¿Vence?</TableHead>
              <TableHead>Tipo vencimiento</TableHead>
              <TableHead className="text-center">Validez</TableHead>
              <TableHead className="text-center">Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  Cargando…
                </TableCell>
              </TableRow>
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  Sin resultados.
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((d) => (
                <TableRow
                  key={d.id}
                  className={`cursor-pointer ${d.active ? '' : 'opacity-60'}`}
                  onClick={() => setDetailDoc(d)}
                >
                  <TableCell className="font-medium">{d.name}</TableCell>
                  <TableCell className="text-muted-foreground">{d.document_category?.name ?? '—'}</TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground" title={d.description ?? ''}>
                    {d.description || '—'}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={d.expires ? 'default' : 'secondary'}>{d.expires ? 'Sí' : 'No'}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{d.expires ? (d.expiration_type?.name ?? '—') : '—'}</TableCell>
                  <TableCell className="text-center text-muted-foreground">
                    {d.expires ? `${d.days_of_validity} días` : '—'}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={d.active ? 'default' : 'secondary'}>{d.active ? 'Activo' : 'Inactivo'}</Badge>
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <Button size="icon" variant="ghost" onClick={() => openEdit(d.id)} title="Editar">
                      <Pencil className="size-4" />
                    </Button>
                    {canEdit &&
                      (d.active ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Dar de baja"
                          onClick={() => {
                            if (!confirm(`¿Dar de baja el documento ${d.name}?`)) return
                            disableDocument.mutate(d.id, {
                              onSuccess: () => toast.success('Documento dado de baja', { description: d.name }),
                              onError: () => toast.error('No se pudo dar de baja'),
                            })
                          }}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      ) : (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Reactivar"
                          onClick={() =>
                            enableDocument.mutate(d.id, {
                              onSuccess: () => toast.success('Documento reactivado', { description: d.name }),
                            })
                          }
                        >
                          <RotateCcw className="size-4 text-primary" />
                        </Button>
                      ))}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        <div className="flex items-center justify-between border-t p-3 text-sm text-muted-foreground">
          <div>{total} documentos</div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Anterior
            </Button>
            <span>
              Página {data?.meta?.page ?? page} de {totalPages}
            </span>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Siguiente
            </Button>
          </div>
        </div>
      </div>

      <DocumentFormModal
        documentId={editingId}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        canEdit={canEdit}
        dType={dType}
      />

      <DocumentDetailSheet
        document={detailDoc}
        open={detailDoc !== null}
        onClose={() => setDetailDoc(null)}
        canEdit={canEdit}
        onEdit={openEdit}
      />
    </div>
  )
}
