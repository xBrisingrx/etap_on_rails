import { FileText, Plus, Trash2, Car } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatDate } from '@/lib/utils'
import type { Aseguradora } from '@/types'
import { useFleet } from './useAseguradoras'
import { usePolizas, useDisablePoliza } from './usePolizas'

interface Props {
  aseguradora: Aseguradora | null
  open: boolean
  onClose: () => void
  canEdit: boolean
  onLoadPoliza: (a: Aseguradora) => void
  onManageFleet: (a: Aseguradora) => void
}

export function AseguradoraDetailSheet({ aseguradora, open, onClose, canEdit, onLoadPoliza, onManageFleet }: Props) {
  const id = open ? (aseguradora?.id ?? null) : null
  const { data: fleet, isLoading: loadingFleet } = useFleet(id)
  const { data: polizas, isLoading: loadingPolizas } = usePolizas(id)
  const disablePoliza = useDisablePoliza()

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="overflow-y-auto">
        {aseguradora && (
          <>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                {aseguradora.name}
                <Badge variant={aseguradora.active ? 'default' : 'secondary'}>
                  {aseguradora.active ? 'Activa' : 'Inactiva'}
                </Badge>
              </SheetTitle>
              <SheetDescription>{aseguradora.description || 'Sin descripción'}</SheetDescription>
            </SheetHeader>

            {/* Flota */}
            <div className="space-y-2 border-t pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Flota{fleet ? ` (${fleet.length})` : ''}</h3>
                {canEdit && (
                  <Button size="sm" variant="outline" onClick={() => onManageFleet(aseguradora)}>
                    <Car className="size-4" /> Gestionar flota
                  </Button>
                )}
              </div>
              {loadingFleet ? (
                <p className="text-sm text-muted-foreground">Cargando…</p>
              ) : (fleet?.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">Sin vehículos asignados.</p>
              ) : (
                <ul className="divide-y rounded-md border">
                  {fleet!.map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <div>
                        <span className="font-medium">{v.code}</span>
                        {v.model && <span className="text-muted-foreground"> · {v.model}</span>}
                      </div>
                      <span className="font-mono text-xs text-muted-foreground">{v.domain || '—'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Pólizas */}
            <div className="space-y-2 border-t pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Pólizas{polizas ? ` (${polizas.length})` : ''}</h3>
                {canEdit && (
                  <Button size="sm" variant="outline" onClick={() => onLoadPoliza(aseguradora)}>
                    <Plus className="size-4" /> Cargar póliza
                  </Button>
                )}
              </div>

              {loadingPolizas ? (
                <p className="text-sm text-muted-foreground">Cargando…</p>
              ) : (polizas?.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">No hay pólizas cargadas.</p>
              ) : (
                <ul className="space-y-2">
                  {polizas!.map((p) => (
                    <li
                      key={p.id}
                      className={`rounded-md border p-3 text-sm ${p.active ? '' : 'opacity-60'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-medium">
                            {p.number || 'Sin número'}
                            {!p.active && <Badge variant="secondary" className="ml-2">Anulada</Badge>}
                          </div>
                          <div className="text-muted-foreground">
                            {formatDate(p.renovation_date ?? '')} → {formatDate(p.expiration_date ?? '')}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {p.renovations_count} vehículo(s) alcanzado(s)
                          </div>
                          {p.files.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-2">
                              {p.files.map((f) => (
                                <a
                                  key={f.id}
                                  href={f.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                                >
                                  <FileText className="size-3" /> {f.filename}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                        {canEdit && p.active && (
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Anular póliza"
                            onClick={() => {
                              if (!confirm(`¿Anular la póliza ${p.number || 's/n'}? Se darán de baja sus renovaciones.`)) return
                              disablePoliza.mutate(
                                { aseguradoraId: aseguradora.id, id: p.id },
                                {
                                  onSuccess: () => toast.success('Póliza anulada'),
                                  onError: () => toast.error('No se pudo anular'),
                                },
                              )
                            }}
                          >
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <SheetFooter>
              <Button variant="outline" onClick={onClose}>
                Cerrar
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
