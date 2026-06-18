import { useState } from 'react'
import { Pencil, Plus, Search, Trash2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { UserFormModal } from '@/features/usuarios/UserFormModal'
import { useDisableUser, useEnableUser, useUsers } from '@/features/usuarios/useUsers'
import { useAuth } from '@/lib/auth'
import type { User } from '@/types'

export function UsuariosPage() {
  const { user: currentUser } = useAuth()
  const [q, setQ] = useState('')
  const [active, setActive] = useState('true')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [editing, setEditing] = useState<User | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  const { data, isLoading } = useUsers({ q, active, page, per_page: perPage })
  const disableUser = useDisableUser()
  const enableUser = useEnableUser()

  const total = data?.meta?.count ?? 0
  const totalPages = data?.meta?.last ?? data?.meta?.pages ?? 1

  function openNew() {
    setEditing(null)
    setModalOpen(true)
  }
  function openEdit(u: User) {
    setEditing(u)
    setModalOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Usuarios</h1>
          <p className="text-sm text-muted-foreground">Administrá los usuarios y sus roles.</p>
        </div>
        <Button onClick={openNew}>
          <Plus className="size-4" /> Nuevo usuario
        </Button>
      </div>

      <div className="rounded-lg border bg-background">
        <div className="flex items-center gap-2 border-b p-3">
          <Search className="size-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre, usuario o email…"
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
            <span>Por página</span>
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
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Usuario</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Rol</TableHead>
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
              data?.data.map((u) => {
                const isSelf = u.id === currentUser?.id
                return (
                  <TableRow key={u.id} className={u.active ? '' : 'opacity-60'}>
                    <TableCell className="font-medium">
                      {u.name}
                      {isSelf && <span className="ml-2 text-xs text-muted-foreground">(vos)</span>}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">@{u.username}</TableCell>
                    <TableCell className="text-muted-foreground">{u.email_address}</TableCell>
                    <TableCell>
                      <Badge variant={u.role === 'admin' ? 'default' : 'secondary'} className="capitalize">
                        {u.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={u.active ? 'default' : 'secondary'}>{u.active ? 'Activo' : 'Inactivo'}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="icon" variant="ghost" onClick={() => openEdit(u)} title="Editar">
                        <Pencil className="size-4" />
                      </Button>
                      {u.active ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Dar de baja"
                          onClick={() => {
                            if (!confirm(`¿Dar de baja al usuario ${u.name}?`)) return
                            disableUser.mutate(u.id, {
                              onSuccess: () => toast.success('Usuario dado de baja', { description: u.name }),
                              onError: (err: any) =>
                                toast.error(err.response?.data?.errors?.join(' · ') ?? 'No se pudo dar de baja'),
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
                            enableUser.mutate(u.id, {
                              onSuccess: () => toast.success('Usuario reactivado', { description: u.name }),
                            })
                          }
                        >
                          <RotateCcw className="size-4 text-primary" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>

        <div className="flex items-center justify-between border-t p-3 text-sm text-muted-foreground">
          <div>{total} usuarios en total</div>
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

      <UserFormModal user={editing} open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  )
}
