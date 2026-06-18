import { useState } from 'react'
import { Plus, Trash2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Combobox } from '@/components/ui/combobox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/lib/auth'
import type { AssignatedType, DType } from '@/types'
import { useAssignatedOptions } from '@/features/assignments/useAssignated'
import { useProfileOptions } from '@/features/profiles/useProfiles'
import {
  useAssignmentsProfiles,
  useAddAssignmentProfile,
  useDisableAssignmentProfile,
  useReactivateAssignmentProfile,
} from '@/features/assignments/useAssignmentsProfiles'

interface Props {
  assignatedType: AssignatedType
  dType: DType
}

export function AssignProfilesPage({ assignatedType, dType }: Props) {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'
  const who = assignatedType === 'Person' ? 'persona' : 'vehículo'

  const [target, setTarget] = useState<number | ''>('')
  const [profileId, setProfileId] = useState<number | ''>('')
  const [startDate, setStartDate] = useState('')

  const { data: targetOptions = [] } = useAssignatedOptions(assignatedType)
  const { data: profiles = [] } = useProfileOptions(dType)
  const { data: assignments = [], isLoading } = useAssignmentsProfiles({
    assignatedType,
    assignatedId: target || null,
    active: 'all',
  })
  const addAssignment = useAddAssignmentProfile()
  const disableAssignment = useDisableAssignmentProfile()
  const reactivateAssignment = useReactivateAssignmentProfile()

  const profileOptions = profiles.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))

  function onAdd() {
    if (!target || !profileId) return
    addAssignment.mutate(
      { assignatedType, assignatedId: Number(target), profile_id: Number(profileId), start_date: startDate || undefined },
      {
        onSuccess: (ap) => {
          toast.success('Perfil asignado', { description: `${ap.profile.name} (se asignaron sus documentos)` })
          setProfileId('')
          setStartDate('')
        },
        onError: (err: any) => toast.error((err.response?.data?.errors ?? ['No se pudo asignar']).join(' · ')),
      },
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Asignar perfiles</h1>
        <p className="text-sm text-muted-foreground">
          Asigná perfiles a cada {who}. Al asignar un perfil se le suman automáticamente sus documentos.
        </p>
      </div>

      <div className="max-w-xl space-y-2">
        <Label>Seleccioná {assignatedType === 'Person' ? 'una persona' : 'un vehículo'}</Label>
        <Combobox
          options={targetOptions}
          value={target}
          onChange={(v) => setTarget(Number(v))}
          placeholder={`Elegí ${who}…`}
          searchPlaceholder={`Buscar ${who}…`}
        />
      </div>

      {target !== '' && (
        <div className="rounded-lg border bg-background">
          {canEdit && (
            <div className="flex flex-wrap items-end gap-2 border-b p-3">
              <div className="min-w-[260px] flex-1">
                <Label className="mb-1 block text-xs text-muted-foreground">Perfil</Label>
                <Combobox
                  options={profileOptions}
                  value={profileId}
                  onChange={(v) => setProfileId(Number(v))}
                  placeholder="Elegí un perfil"
                  searchPlaceholder="Buscar perfil…"
                />
              </div>
              <div>
                <Label className="mb-1 block text-xs text-muted-foreground">Inicio</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-40" />
              </div>
              <Button onClick={onAdd} disabled={!profileId || addAssignment.isPending}>
                <Plus className="size-4" /> Asignar perfil
              </Button>
            </div>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Perfil</TableHead>
                <TableHead>Inicio</TableHead>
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
              ) : assignments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    Sin perfiles asignados.
                  </TableCell>
                </TableRow>
              ) : (
                assignments.map((a) => (
                  <TableRow key={a.id} className={a.active ? '' : 'opacity-60'}>
                    <TableCell className="font-medium">{a.profile.code}</TableCell>
                    <TableCell>{a.profile.name}</TableCell>
                    <TableCell className="text-muted-foreground">{a.start_date || '—'}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={a.active ? 'default' : 'secondary'}>{a.active ? 'Activo' : 'Inactivo'}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {canEdit &&
                        (a.active ? (
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Dar de baja (y sus documentos no compartidos)"
                            onClick={() => {
                              if (!confirm(`¿Dar de baja el perfil ${a.profile.name}?`)) return
                              disableAssignment.mutate(
                                { id: a.id },
                                {
                                  onSuccess: () => toast.success('Perfil dado de baja'),
                                  onError: () => toast.error('No se pudo dar de baja'),
                                },
                              )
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
                              reactivateAssignment.mutate(
                                { id: a.id },
                                { onSuccess: () => toast.success('Perfil reactivado') },
                              )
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
        </div>
      )}
    </div>
  )
}
