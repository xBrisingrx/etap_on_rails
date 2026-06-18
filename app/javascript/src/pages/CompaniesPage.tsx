import { useState } from 'react'
import { Pencil, Plus, Search, Trash2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CompanyFormModal } from '@/features/companies/CompanyFormModal'
import { useCompanies, useDisableCompany, useEnableCompany } from '@/features/companies/useCompanies'
import { useAuth } from '@/lib/auth'
import type { DType } from '@/types'

export function CompaniesPage({ dType = 'people' }: { dType?: DType }) {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'

  const [q, setQ] = useState('')
  const [active, setActive] = useState('true')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  const { data, isLoading } = useCompanies({ q, active, d_type: dType, page, per_page: perPage })
  const disableCompany = useDisableCompany()
  const enableCompany = useEnableCompany()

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
          <h1 className="text-2xl font-semibold">Empresas</h1>
          <p className="text-sm text-muted-foreground">Administrá las empresas del sistema.</p>
        </div>
        {canEdit && (
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nueva empresa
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
              <TableHead>Tipo</TableHead>
              <TableHead>Descripción</TableHead>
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
              data?.data.map((c) => (
                <TableRow key={c.id} className={c.active ? '' : 'opacity-60'}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="capitalize">{c.d_type === 'people' ? 'Personas' : 'Vehículos'}</TableCell>
                  <TableCell className="text-muted-foreground">{c.description || '—'}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={c.active ? 'default' : 'secondary'}>{c.active ? 'Activa' : 'Inactiva'}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="icon" variant="ghost" onClick={() => openEdit(c.id)} title="Ver / editar">
                      <Pencil className="size-4" />
                    </Button>
                    {canEdit &&
                      (c.active ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Dar de baja"
                          onClick={() => {
                            if (!confirm(`¿Dar de baja la empresa ${c.name}?`)) return
                            disableCompany.mutate(c.id, {
                              onSuccess: () => toast.success('Empresa dada de baja', { description: c.name }),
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
                            enableCompany.mutate(c.id, {
                              onSuccess: () => toast.success('Empresa reactivada', { description: c.name }),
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
          <div>{total} empresas</div>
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

      <CompanyFormModal
        companyId={editingId}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        canEdit={canEdit}
        dType={dType}
      />
    </div>
  )
}
