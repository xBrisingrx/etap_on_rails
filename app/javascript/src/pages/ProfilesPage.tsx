import { useState } from 'react'
import { Pencil, Plus, Search, Trash2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ProfileFormModal } from '@/features/profiles/ProfileFormModal'
import { ProfileDetailSheet } from '@/features/profiles/ProfileDetailSheet'
import { useProfiles, useDisableProfile, useEnableProfile } from '@/features/profiles/useProfiles'
import { useAuth } from '@/lib/auth'
import type { DType, Profile } from '@/types'

export function ProfilesPage({ dType = 'people' }: { dType?: DType }) {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'

  const [q, setQ] = useState('')
  const [active, setActive] = useState('all')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [detailProfile, setDetailProfile] = useState<Profile | null>(null)

  const { data, isLoading } = useProfiles({ q, active, d_type: dType, page, per_page: perPage })
  const disableProfile = useDisableProfile()
  const enableProfile = useEnableProfile()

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
          <h1 className="text-2xl font-semibold">Perfiles</h1>
          <p className="text-sm text-muted-foreground">Administrá los perfiles (roles) del sistema.</p>
        </div>
        {canEdit && (
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nuevo perfil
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
              <TableHead>Descripción</TableHead>
              <TableHead>Vigencia</TableHead>
              <TableHead className="text-center">Documentos</TableHead>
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
                  onClick={() => setDetailProfile(p)}
                >
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground" title={p.description ?? ''}>
                    {p.description || '—'}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {(p.start_date || '—')} → {(p.end_date || '—')}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline">{p.documents_count}</Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={p.active ? 'default' : 'secondary'}>{p.active ? 'Activo' : 'Inactivo'}</Badge>
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <Button size="icon" variant="ghost" onClick={() => openEdit(p.id)} title="Editar">
                      <Pencil className="size-4" />
                    </Button>
                    {canEdit &&
                      (p.active ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Dar de baja"
                          onClick={() => {
                            if (!confirm(`¿Dar de baja el perfil ${p.name}?`)) return
                            disableProfile.mutate(p.id, {
                              onSuccess: () => toast.success('Perfil dado de baja', { description: p.name }),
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
                            enableProfile.mutate(p.id, {
                              onSuccess: () => toast.success('Perfil reactivado', { description: p.name }),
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
          <div>{total} perfiles</div>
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

      <ProfileFormModal
        profileId={editingId}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        canEdit={canEdit}
        dType={dType}
      />

      <ProfileDetailSheet
        profile={detailProfile}
        open={detailProfile !== null}
        onClose={() => setDetailProfile(null)}
        canEdit={canEdit}
        onEdit={openEdit}
      />
    </div>
  )
}
