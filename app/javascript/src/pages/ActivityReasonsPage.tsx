import { useState } from 'react'
import { Pencil, Plus, Search, Trash2, RotateCcw, FileBadge } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ActivityReasonFormModal } from '@/features/activity_reasons/ActivityReasonFormModal'
import {
  useActivityReasons,
  useDisableActivityReason,
  useEnableActivityReason,
} from '@/features/activity_reasons/useActivityReasons'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { ReasonDocumentsModal } from '@/features/activity_reasons/ReasonDocumentsModal'
import type { DType, ActivityKind, ActivityReason } from '@/types'

export function ActivityReasonsPage({ dType }: { dType: DType }) {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'
  const subject = dType === 'people' ? 'personas' : 'vehículos'

  const [kind, setKind] = useState<ActivityKind>('baja')
  const [q, setQ] = useState('')
  const [active, setActive] = useState('true')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  // Motivo del que se están administrando los documentos exigidos.
  const [docsReason, setDocsReason] = useState<ActivityReason | null>(null)

  const { data, isLoading } = useActivityReasons({ q, active, d_type: dType, kind, page, per_page: perPage })
  const disableReason = useDisableActivityReason()
  const enableReason = useEnableActivityReason()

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
          <h1 className="text-2xl font-semibold">Motivos de alta y baja</h1>
          <p className="text-sm text-muted-foreground">Motivos para dar de alta y baja {subject}.</p>
        </div>
        {canEdit && (
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nuevo motivo de {kind}
          </Button>
        )}
      </div>

      {/* Segmentado por tipo de movimiento */}
      <div className="inline-flex rounded-md border bg-background p-0.5 text-sm">
        {(['baja', 'alta'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setKind(k)
              setPage(1)
            }}
            className={cn(
              'rounded px-3 py-1 capitalize transition-colors',
              kind === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {k === 'baja' ? 'Bajas' : 'Altas'}
          </button>
        ))}
      </div>

      <div className="rounded-lg border bg-background">
        <div className="flex items-center gap-2 border-b p-3">
          <Search className="size-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por motivo…"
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
              <TableHead>Motivo</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead className="text-center">Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground">
                  Cargando…
                </TableCell>
              </TableRow>
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground">
                  Sin resultados.
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((ar) => (
                <TableRow key={ar.id} className={ar.active ? '' : 'opacity-60'}>
                  <TableCell className="font-medium">{ar.reason}</TableCell>
                  <TableCell className="text-muted-foreground">{ar.description || '—'}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={ar.active ? 'default' : 'secondary'}>{ar.active ? 'Activo' : 'Inactivo'}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {/* Sólo los motivos de baja exigen documentación. */}
                    {kind === 'baja' && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setDocsReason(ar)}
                        title="Documentos que exige este motivo"
                      >
                        <FileBadge className="size-4 text-primary" />
                      </Button>
                    )}
                    <Button size="icon" variant="ghost" onClick={() => openEdit(ar.id)} title="Ver / editar">
                      <Pencil className="size-4" />
                    </Button>
                    {canEdit &&
                      (ar.active ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Dar de baja"
                          onClick={() => {
                            if (!confirm(`¿Dar de baja el motivo ${ar.reason}?`)) return
                            disableReason.mutate(ar.id, {
                              onSuccess: () => toast.success('Motivo dado de baja', { description: ar.reason }),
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
                            enableReason.mutate(ar.id, {
                              onSuccess: () => toast.success('Motivo reactivado', { description: ar.reason }),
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
          <div>{total} motivos</div>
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

      <ActivityReasonFormModal
        recordId={editingId}
        dType={dType}
        kind={kind}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        canEdit={canEdit}
      />

      <ReasonDocumentsModal
        reason={docsReason}
        dType={dType}
        open={docsReason !== null}
        onClose={() => setDocsReason(null)}
        canEdit={canEdit}
      />
    </div>
  )
}
