import { useState } from 'react'
import { Eye, Plus, FileText, FileX } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Combobox } from '@/components/ui/combobox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/lib/auth'
import type { AssignatedType, AssignmentDocument } from '@/types'
import { useAssignatedOptions } from '@/features/assignments/useAssignated'
import { useAssignmentsProfiles } from '@/features/assignments/useAssignmentsProfiles'
import { useAssignmentsDocuments } from '@/features/assignments/useAssignmentsDocuments'
import { usePerson } from '@/features/people/usePeople'
import { useVehicle } from '@/features/vehicles/useVehicles'
import { RenovationsModal } from '@/features/renovations/RenovationsModal'

interface Props {
  assignatedType: AssignatedType
}

// Estado de vencimiento (color) según el último vencimiento.
function expirationBadge(ad: AssignmentDocument) {
  if (!ad.document.expires) return <Badge variant="secondary">No vence</Badge>
  const exp = ad.last_renovation?.expiration_date
  if (!exp) return <Badge variant="destructive">Sin vencimiento</Badge>
  const days = Math.ceil((new Date(exp).getTime() - Date.now()) / 86_400_000)
  if (days < 0) return <Badge variant="destructive">Vencido · {exp}</Badge>
  if (days <= 30) return <Badge className="bg-orange-500 text-white">Por vencer · {exp}</Badge>
  return <Badge className="bg-green-600 text-white">Vigente · {exp}</Badge>
}

export function VencimientosPage({ assignatedType }: Props) {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'
  const who = assignatedType === 'Person' ? 'persona' : 'vehículo'

  const [target, setTarget] = useState<number | ''>('')
  const [modalAd, setModalAd] = useState<AssignmentDocument | null>(null)

  const { data: targetOptions = [] } = useAssignatedOptions(assignatedType)
  const assignatedId = target || null
  const { data: person } = usePerson(assignatedType === 'Person' ? assignatedId : null)
  const { data: vehicle } = useVehicle(assignatedType === 'Vehicle' ? assignatedId : null)
  const { data: profiles = [] } = useAssignmentsProfiles({ assignatedType, assignatedId })
  const { data: documents = [], isLoading } = useAssignmentsDocuments({ assignatedType, assignatedId })

  const info: { label: string; value: string }[] =
    assignatedType === 'Person' && person
      ? [
          { label: 'Legajo', value: String(person.file) },
          { label: 'Apellido y nombre', value: person.fullname },
          { label: 'DNI', value: person.dni || '—' },
          { label: 'Empresa', value: person.company?.name || '—' },
        ]
      : vehicle
        ? [
            { label: 'Código', value: vehicle.code },
            { label: 'Dominio', value: vehicle.domain || '—' },
            { label: 'Marca / Modelo', value: [vehicle.vehicle_brand?.name, vehicle.vehicle_model?.name].filter(Boolean).join(' ') || '—' },
            { label: 'Empresa', value: vehicle.company?.name || '—' },
          ]
        : []

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Vencimientos · {assignatedType === 'Person' ? 'Personas' : 'Vehículos'}</h1>
        <p className="text-sm text-muted-foreground">Buscá {assignatedType === 'Person' ? 'una persona' : 'un vehículo'} y registrá los vencimientos de su documentación.</p>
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

      {target !== '' && info.length > 0 && (
        <div className="grid grid-cols-2 gap-3 rounded-lg border bg-background p-4 sm:grid-cols-4">
          {info.map((i) => (
            <div key={i.label}>
              <div className="text-xs text-muted-foreground">{i.label}</div>
              <div className="font-medium">{i.value}</div>
            </div>
          ))}
        </div>
      )}

      {target !== '' && (
        <>
          {/* ----- Perfiles asignados ----- */}
          <div className="rounded-lg border bg-background">
            <div className="border-b p-3 font-medium">Perfiles asignados</div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Perfil</TableHead>
                  <TableHead>Inicio</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profiles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground">Sin perfiles asignados.</TableCell>
                  </TableRow>
                ) : (
                  profiles.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.profile.code}</TableCell>
                      <TableCell>{p.profile.name}</TableCell>
                      <TableCell className="text-muted-foreground">{p.start_date || '—'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* ----- Documentos asignados (tabla principal) ----- */}
          <div className="rounded-lg border bg-background">
            <div className="border-b p-3 font-medium">Documentos asignados</div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-14 text-center">Archivo</TableHead>
                  <TableHead>Documento</TableHead>
                  <TableHead>Origen</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Vencimientos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">Cargando…</TableCell>
                  </TableRow>
                ) : documents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">Sin documentos asignados.</TableCell>
                  </TableRow>
                ) : (
                  documents.map((ad) => {
                    const file = ad.last_renovation?.files[0]
                    return (
                      <TableRow key={ad.id}>
                        <TableCell className="text-center">
                          {file ? (
                            <a href={file.url} target="_blank" rel="noreferrer" title={file.filename} className="text-primary">
                              <FileText className="mx-auto size-5" />
                            </a>
                          ) : (
                            <FileX className="mx-auto size-5 text-destructive" aria-label="Sin archivo" />
                          )}
                        </TableCell>
                        <TableCell className="font-medium">{ad.document.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{ad.custom ? 'Manual' : 'Por perfil'}</Badge>
                        </TableCell>
                        <TableCell>{expirationBadge(ad)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant={ad.has_renovations ? 'outline' : 'default'}
                            onClick={() => setModalAd(ad)}
                          >
                            {ad.has_renovations ? <Eye className="size-4" /> : <Plus className="size-4" />}
                            {ad.has_renovations ? 'Ver' : 'Registrar'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <RenovationsModal
        assignmentDocument={modalAd}
        open={modalAd !== null}
        onClose={() => setModalAd(null)}
        canEdit={canEdit}
      />
    </div>
  )
}
