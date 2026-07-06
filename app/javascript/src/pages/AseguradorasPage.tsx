import { useState } from 'react'
import { Pencil, Plus, Search, Trash2, RotateCcw, FileUp, Car } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AseguradoraFormModal } from '@/features/aseguradoras/AseguradoraFormModal'
import { AseguradoraDetailSheet } from '@/features/aseguradoras/AseguradoraDetailSheet'
import { PolizaFormModal } from '@/features/aseguradoras/PolizaFormModal'
import { FleetModal } from '@/features/aseguradoras/FleetModal'
import {
  useAseguradoras,
  useDisableAseguradora,
  useEnableAseguradora,
} from '@/features/aseguradoras/useAseguradoras'
import { useAuth } from '@/lib/auth'
import type { Aseguradora } from '@/types'

export function AseguradorasPage() {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'

  const [q, setQ] = useState('')
  const [active, setActive] = useState('true')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [detail, setDetail] = useState<Aseguradora | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [polizaFor, setPolizaFor] = useState<Aseguradora | null>(null)
  const [polizaOpen, setPolizaOpen] = useState(false)
  const [fleetFor, setFleetFor] = useState<Aseguradora | null>(null)
  const [fleetOpen, setFleetOpen] = useState(false)

  const { data, isLoading } = useAseguradoras({ q, active, page, per_page: perPage })
  const disableAseguradora = useDisableAseguradora()
  const enableAseguradora = useEnableAseguradora()

  function openNew() {
    setEditingId(null)
    setModalOpen(true)
  }
  function openEdit(id: number) {
    setEditingId(id)
    setModalOpen(true)
  }
  function openDetail(a: Aseguradora) {
    setDetail(a)
    setDetailOpen(true)
  }
  function openPoliza(a: Aseguradora) {
    setPolizaFor(a)
    setPolizaOpen(true)
  }
  function openFleet(a: Aseguradora) {
    setFleetFor(a)
    setFleetOpen(true)
  }

  const total = data?.meta?.count ?? 0
  const totalPages = data?.meta?.last ?? data?.meta?.pages ?? 1

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Aseguradoras</h1>
          <p className="text-sm text-muted-foreground">
            Aseguradoras de la flota y carga de pólizas de seguro.
          </p>
        </div>
        {canEdit && (
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nueva aseguradora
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
              <option value="true">Activas</option>
              <option value="false">Inactivas</option>
              <option value="all">Todas</option>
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
              <TableHead>Descripción</TableHead>
              <TableHead className="text-center">Flota</TableHead>
              <TableHead className="text-center">Estado</TableHead>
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
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  Sin resultados.
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((a) => (
                <TableRow key={a.id} className={a.active ? '' : 'opacity-60'}>
                  <TableCell>
                    <button className="font-medium hover:underline" onClick={() => openDetail(a)}>
                      {a.name}
                    </button>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{a.description || '—'}</TableCell>
                  <TableCell className="text-center">{a.fleet_count}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={a.active ? 'default' : 'secondary'}>{a.active ? 'Activa' : 'Inactiva'}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {canEdit && a.active && (
                      <>
                        <Button size="icon" variant="ghost" onClick={() => openFleet(a)} title="Gestionar flota">
                          <Car className="size-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => openPoliza(a)} title="Cargar póliza">
                          <FileUp className="size-4 text-primary" />
                        </Button>
                      </>
                    )}
                    <Button size="icon" variant="ghost" onClick={() => openEdit(a.id)} title="Editar">
                      <Pencil className="size-4" />
                    </Button>
                    {canEdit &&
                      (a.active ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Dar de baja"
                          onClick={() => {
                            if (!confirm(`¿Dar de baja la aseguradora ${a.name}?`)) return
                            disableAseguradora.mutate(a.id, {
                              onSuccess: () => toast.success('Aseguradora dada de baja', { description: a.name }),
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
                            enableAseguradora.mutate(a.id, {
                              onSuccess: () => toast.success('Aseguradora reactivada', { description: a.name }),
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
          <div>{total} aseguradoras</div>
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

      <AseguradoraFormModal
        aseguradoraId={editingId}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        canEdit={canEdit}
      />
      <AseguradoraDetailSheet
        aseguradora={detail}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        canEdit={canEdit}
        onLoadPoliza={(a) => {
          setDetailOpen(false)
          openPoliza(a)
        }}
        onManageFleet={(a) => {
          setDetailOpen(false)
          openFleet(a)
        }}
      />
      <PolizaFormModal aseguradora={polizaFor} open={polizaOpen} onClose={() => setPolizaOpen(false)} />
      <FleetModal aseguradora={fleetFor} open={fleetOpen} onClose={() => setFleetOpen(false)} />
    </div>
  )
}
