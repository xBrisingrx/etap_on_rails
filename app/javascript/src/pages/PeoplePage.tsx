import { useState } from 'react'
import { Pencil, Plus, Search, Trash2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PersonFormModal } from '@/features/people/PersonFormModal'
import { PersonDetailSheet } from '@/features/people/PersonDetailSheet'
import { usePeople, useDisablePerson, useEnablePerson } from '@/features/people/usePeople'
import { StatusChangeModal, type StatusChangePayload } from '@/features/activity/StatusChangeModal'
import { PendingDocumentsModal } from '@/features/activity/PendingDocumentsModal'
import { ProcessStatusBadge } from '@/features/activity/ProcessStatusBadge'
import { useAuth } from '@/lib/auth'
import type { Person, ActivityKind } from '@/types'

export function PeoplePage() {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'

  const [q, setQ] = useState('')
  const [active, setActive] = useState('true')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [detailPerson, setDetailPerson] = useState<Person | null>(null)
  const [statusTarget, setStatusTarget] = useState<{ person: Person; action: ActivityKind } | null>(null)
  // Persona de la que se están mirando los documentos pendientes.
  const [pendingId, setPendingId] = useState<number | null>(null)

  const { data, isLoading } = usePeople({ q, active, page, per_page: perPage })
  const disablePerson = useDisablePerson()
  const enablePerson = useEnablePerson()

  function confirmStatusChange(payload: StatusChangePayload) {
    if (!statusTarget) return
    const { person, action } = statusTarget
    const mutation = action === 'baja' ? disablePerson : enablePerson
    mutation.mutate(
      { id: person.id, ...payload },
      {
        onSuccess: () => {
          toast.success(action === 'baja' ? 'Persona dada de baja' : 'Persona reactivada', { description: person.fullname })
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
          <h1 className="text-2xl font-semibold">Personas</h1>
          <p className="text-sm text-muted-foreground">Administrá las personas del sistema.</p>
        </div>
        {canEdit && (
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nueva persona
          </Button>
        )}
      </div>

      <div className="rounded-lg border bg-background">
        <div className="flex items-center gap-2 border-b p-3">
          <Search className="size-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre, apellido, DNI o legajo…"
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
              <TableHead>Legajo</TableHead>
              <TableHead>Apellido y nombre</TableHead>
              <TableHead>DNI</TableHead>
              <TableHead>Empresa</TableHead>
              <TableHead className="text-center">Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  Cargando…
                </TableCell>
              </TableRow>
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  Sin resultados.
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((p) => (
                <TableRow
                  key={p.id}
                  className={`cursor-pointer ${p.active ? '' : 'opacity-60'}`}
                  onClick={() => setDetailPerson(p)}
                >
                  <TableCell className="font-medium">{p.file}</TableCell>
                  <TableCell>{p.fullname}</TableCell>
                  <TableCell className="text-muted-foreground">{p.dni || '—'}</TableCell>
                  <TableCell className="text-muted-foreground">{p.company?.name || '—'}</TableCell>
                  {/* stopPropagation: la fila entera abre el detalle de la persona. */}
                  <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                    <ProcessStatusBadge
                      status={p.status}
                      active={p.active}
                      inProcess={p.in_process}
                      onShowPending={() => setPendingId(p.id)}
                    />
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <Button size="icon" variant="ghost" onClick={() => openEdit(p.id)} title="Ver / editar">
                      <Pencil className="size-4" />
                    </Button>
                    {canEdit &&
                      (p.active ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Dar de baja"
                          onClick={() => setStatusTarget({ person: p, action: 'baja' })}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      ) : (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Reactivar"
                          onClick={() => setStatusTarget({ person: p, action: 'alta' })}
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
          <div>{total} personas</div>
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

      <PersonFormModal personId={editingId} open={modalOpen} onClose={() => setModalOpen(false)} canEdit={canEdit} />

      <PendingDocumentsModal
        type="Person"
        id={pendingId}
        open={pendingId !== null}
        onClose={() => setPendingId(null)}
      />

      <PersonDetailSheet
        person={detailPerson}
        open={detailPerson !== null}
        onClose={() => setDetailPerson(null)}
        canEdit={canEdit}
        onEdit={openEdit}
      />

      {statusTarget && (
        <StatusChangeModal
          open
          onClose={() => setStatusTarget(null)}
          dType="people"
          action={statusTarget.action}
          recordName={statusTarget.person.fullname}
          isPending={disablePerson.isPending || enablePerson.isPending}
          onConfirm={confirmStatusChange}
        />
      )}
    </div>
  )
}
