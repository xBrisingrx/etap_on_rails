import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import type { Aseguradora } from '@/types'
import { useFleetPool, useSetFleet } from './useAseguradoras'

interface Props {
  aseguradora: Aseguradora | null
  open: boolean
  onClose: () => void
}

// Gestiona qué vehículos (con el Seguro asignado) pertenecen a esta aseguradora.
// Tildar un vehículo que está en otra aseguradora lo mueve a ésta; destildar lo libera.
export function FleetModal({ aseguradora, open, onClose }: Props) {
  const { data: pool, isLoading } = useFleetPool(open)
  const setFleet = useSetFleet()

  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<Set<number>>(new Set())

  // Al abrir, pre-tildar los vehículos que ya pertenecen a esta aseguradora.
  useEffect(() => {
    if (!open || !aseguradora) return
    setQ('')
    setSelected(new Set((pool ?? []).filter((v) => v.aseguradora?.id === aseguradora.id).map((v) => v.id)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pool, aseguradora])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return pool ?? []
    return (pool ?? []).filter(
      (v) =>
        v.code.toLowerCase().includes(term) ||
        (v.domain ?? '').toLowerCase().includes(term) ||
        (v.model ?? '').toLowerCase().includes(term),
    )
  }, [pool, q])

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  async function save() {
    if (!aseguradora) return
    try {
      const fleet = await setFleet.mutateAsync({ aseguradoraId: aseguradora.id, vehicle_ids: [...selected] })
      toast.success('Flota actualizada', { description: `${fleet.length} vehículo(s) en la flota.` })
      onClose()
    } catch {
      toast.error('No se pudo actualizar la flota')
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Gestionar flota</DialogTitle>
          <DialogDescription>
            {aseguradora?.name} · seleccioná los vehículos que asegura ({selected.size} seleccionado/s).
          </DialogDescription>
        </DialogHeader>

        <Input placeholder="Buscar por código, dominio o modelo…" value={q} onChange={(e) => setQ(e.target.value)} />

        <div className="max-h-72 overflow-y-auto rounded-md border">
          {isLoading ? (
            <p className="p-3 text-sm text-muted-foreground">Cargando…</p>
          ) : (pool?.length ?? 0) === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">
              No hay vehículos con el documento de Seguro asignado. Asigná el Seguro a los vehículos primero.
            </p>
          ) : filtered.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">Sin resultados para “{q}”.</p>
          ) : (
            filtered.map((v) => {
              const other = v.aseguradora && v.aseguradora.id !== aseguradora?.id ? v.aseguradora : null
              return (
                <label
                  key={v.id}
                  className="flex cursor-pointer items-center gap-2 border-b px-3 py-2 text-sm last:border-0 hover:bg-accent"
                >
                  <input type="checkbox" checked={selected.has(v.id)} onChange={() => toggle(v.id)} />
                  <span className="font-medium">{v.code}</span>
                  <span className="text-muted-foreground">
                    {v.domain ?? '—'}
                    {v.model ? ` · ${v.model}` : ''}
                  </span>
                  {other && (
                    <Badge variant="secondary" className="ml-auto" title="Se moverá a esta aseguradora">
                      en {other.name}
                    </Badge>
                  )}
                </label>
              )
            })
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
          <Button onClick={save} disabled={setFleet.isPending}>
            {setFleet.isPending ? 'Guardando…' : 'Guardar flota'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
