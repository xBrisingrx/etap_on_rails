import { useState } from 'react'
import { Pencil, Plus, Search, Trash2, RotateCcw, ImageIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VehicleFormModal } from '@/features/vehicles/VehicleFormModal'
import { VehicleDetailSheet } from '@/features/vehicles/VehicleDetailSheet'
import { PendingDocumentsModal } from '@/features/activity/PendingDocumentsModal'
import { ProcessStatusBadge } from '@/features/activity/ProcessStatusBadge'
import { useVehicles, useDisableVehicle, useEnableVehicle } from '@/features/vehicles/useVehicles'
import { StatusChangeModal, type StatusChangePayload } from '@/features/activity/StatusChangeModal'
import { useAuth } from '@/lib/auth'
import type { Vehicle, ActivityKind } from '@/types'

export function VehiclesPage() {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'

  const [q, setQ] = useState('')
  const [active, setActive] = useState('true')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [detailVehicle, setDetailVehicle] = useState<Vehicle | null>(null)
  const [statusTarget, setStatusTarget] = useState<{ vehicle: Vehicle; action: ActivityKind } | null>(null)
  // Vehículo del que se están mirando los documentos pendientes.
  const [pendingId, setPendingId] = useState<number | null>(null)

  const { data, isLoading } = useVehicles({ q, active, page, per_page: perPage })
  const disableVehicle = useDisableVehicle()
  const enableVehicle = useEnableVehicle()

  function confirmStatusChange(payload: StatusChangePayload) {
    if (!statusTarget) return
    const { vehicle, action } = statusTarget
    const mutation = action === 'baja' ? disableVehicle : enableVehicle
    mutation.mutate(
      { id: vehicle.id, ...payload },
      {
        onSuccess: () => {
          toast.success(action === 'baja' ? 'Vehículo dado de baja' : 'Vehículo reactivado', { description: vehicle.code })
          setStatusTarget(null)
        },
        onError: () => toast.error('No se pudo completar la operación'),
      },
    )
  }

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
          <h1 className="text-2xl font-semibold">Vehículos</h1>
          <p className="text-sm text-muted-foreground">Administrá los vehículos de la flota.</p>
        </div>
        {canEdit && (
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nuevo vehículo
          </Button>
        )}
      </div>

      <div className="rounded-lg border bg-background">
        <div className="flex items-center gap-2 border-b p-3">
          <Search className="size-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por código, dominio o chasis…"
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
              <TableHead className="w-14"></TableHead>
              <TableHead>Código</TableHead>
              <TableHead>Dominio</TableHead>
              <TableHead>Marca / Modelo</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Empresa</TableHead>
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
              data?.data.map((v) => (
                <TableRow
                  key={v.id}
                  className={`cursor-pointer ${v.active ? '' : 'opacity-60'}`}
                  onClick={() => setDetailVehicle(v)}
                >
                  <TableCell>
                    {v.images[0] ? (
                      <img src={v.images[0].url} alt={v.code} className="size-10 rounded object-cover" />
                    ) : (
                      <div className="flex size-10 items-center justify-center rounded bg-muted text-muted-foreground">
                        <ImageIcon className="size-4" />
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{v.code}</TableCell>
                  <TableCell>{v.domain || '—'}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {[v.vehicle_brand?.name, v.vehicle_model?.name].filter(Boolean).join(' ') || '—'}
                  </TableCell>
                  <TableCell>{v.vehicle_type?.name || '—'}</TableCell>
                  <TableCell className="text-muted-foreground">{v.company?.name || '—'}</TableCell>
                  {/* stopPropagation: la fila entera abre el detalle del vehículo. */}
                  <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                    <ProcessStatusBadge
                      status={v.status}
                      active={v.active}
                      inProcess={v.in_process}
                      onShowPending={() => setPendingId(v.id)}
                    />
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <Button size="icon" variant="ghost" onClick={() => openEdit(v.id)} title="Ver / editar">
                      <Pencil className="size-4" />
                    </Button>
                    {canEdit &&
                      (v.active ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Dar de baja"
                          onClick={() => setStatusTarget({ vehicle: v, action: 'baja' })}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      ) : (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Reactivar"
                          onClick={() => setStatusTarget({ vehicle: v, action: 'alta' })}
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
          <div>{total} vehículos</div>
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

      <VehicleFormModal vehicleId={editingId} open={modalOpen} onClose={() => setModalOpen(false)} canEdit={canEdit} />

      <PendingDocumentsModal
        type="Vehicle"
        id={pendingId}
        open={pendingId !== null}
        onClose={() => setPendingId(null)}
      />

      <VehicleDetailSheet
        vehicle={detailVehicle}
        open={detailVehicle !== null}
        onClose={() => setDetailVehicle(null)}
        canEdit={canEdit}
        onEdit={openEdit}
      />

      {statusTarget && (
        <StatusChangeModal
          open
          onClose={() => setStatusTarget(null)}
          dType="vehicles"
          action={statusTarget.action}
          recordName={statusTarget.vehicle.code}
          isPending={disableVehicle.isPending || enableVehicle.isPending}
          onConfirm={confirmStatusChange}
        />
      )}
    </div>
  )
}
