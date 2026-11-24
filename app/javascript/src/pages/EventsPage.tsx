import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useEvents } from '@/features/eventos/useEvents'
import type { AuditEvent } from '@/types'

const ENTITY_LABELS: Record<string, string> = {
  Person: 'Persona',
  Company: 'Empresa',
  Profile: 'Perfil',
  Document: 'Documento',
  User: 'Usuario',
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  active: 'Estado',
  description: 'Descripción',
  code: 'Código',
  email: 'Email',
  last_name: 'Apellido',
  file: 'Legajo',
  // Propagación de un documento "aplica a todos" (ver GlobalDocumentAssigner).
  assignments_created: 'Asignaciones creadas',
  assignments_reactivated: 'Asignaciones reactivadas',
}

function entityLabel(e: AuditEvent) {
  const type = ENTITY_LABELS[e.auditable_type] ?? e.auditable_type
  const label = e.record_label ? `"${e.record_label}"` : `#${e.auditable_id}`
  return `${type} — ${label}`
}

export function EventsPage() {
  const [actionType, setActionType] = useState('')
  const [type, setType] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)

  const { data, isLoading } = useEvents({ action_type: actionType, type, page, per_page: perPage })

  const total = data?.meta?.count ?? 0
  const totalPages = data?.meta?.last ?? data?.meta?.pages ?? 1

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Registro de eventos</h1>
          <p className="text-sm text-muted-foreground">Auditoría de altas y modificaciones.</p>
        </div>
      </div>

      <div className="rounded-lg border bg-background">
        <div className="flex items-center gap-2 border-b p-3">
          <div className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            <select
              value={actionType}
              onChange={(e) => {
                setActionType(e.target.value)
                setPage(1)
              }}
              className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="">Todas</option>
              <option value="create">Creación</option>
              <option value="update">Edición</option>
            </select>
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value)
                setPage(1)
              }}
              className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="">Todas</option>
              <option value="Person">Personas</option>
              <option value="Company">Empresas</option>
              <option value="Profile">Perfiles</option>
              <option value="Document">Documentos</option>
              <option value="User">Usuarios</option>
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
              <TableHead>Fecha y hora</TableHead>
              <TableHead>Usuario</TableHead>
              <TableHead>Acción</TableHead>
              <TableHead>Entidad</TableHead>
              <TableHead>Cambios</TableHead>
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
              data?.data.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="whitespace-nowrap">{new Date(e.created_at).toLocaleString('es-AR')}</TableCell>
                  <TableCell>{e.user?.name ?? 'Sistema'}</TableCell>
                  <TableCell>
                    {e.action === 'create' ? (
                      <Badge variant="default">Creó</Badge>
                    ) : (
                      <Badge variant="secondary">Editó</Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{entityLabel(e)}</TableCell>
                  <TableCell>
                    {e.action === 'create' ? (
                      <span className="text-muted-foreground">Registro creado</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {Object.keys(e.changeset).map((k) => (
                          <Badge key={k} variant="outline">
                            {FIELD_LABELS[k] ?? k}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        <div className="flex items-center justify-between border-t p-3 text-sm text-muted-foreground">
          <div>{total} eventos</div>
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
    </div>
  )
}
