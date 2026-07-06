import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Aseguradora } from '@/types'
import { useFleet } from './useAseguradoras'
import { useCreatePoliza } from './usePolizas'

const polizaSchema = z
  .object({
    number: z.string().trim().optional().or(z.literal('')),
    renovation_date: z.string().min(1, 'La vigencia desde es obligatoria'),
    expiration_date: z.string().min(1, 'La vigencia hasta es obligatoria'),
  })
  .refine((d) => d.expiration_date >= d.renovation_date, {
    path: ['expiration_date'],
    message: 'La vigencia hasta debe ser posterior a desde',
  })
type PolizaForm = z.infer<typeof polizaSchema>

interface Props {
  aseguradora: Aseguradora | null
  open: boolean
  onClose: () => void
}

// Carga una póliza y la propaga a la flota. Por defecto cubre todos los vehículos;
// se puede destildar para acotar el alcance (envía vehicle_ids sólo si es un subconjunto).
export function PolizaFormModal({ aseguradora, open, onClose }: Props) {
  const { data: fleet } = useFleet(open ? (aseguradora?.id ?? null) : null)
  const createPoliza = useCreatePoliza()

  const [files, setFiles] = useState<File[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PolizaForm>({
    resolver: zodResolver(polizaSchema),
    defaultValues: { number: '', renovation_date: '', expiration_date: '' },
  })

  // Al abrir (o cambiar la flota) reseteamos el form y seleccionamos toda la flota.
  useEffect(() => {
    if (!open) return
    reset({ number: '', renovation_date: '', expiration_date: '' })
    setFiles([])
    setSelected(new Set((fleet ?? []).map((v) => v.id)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, fleet])

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const fleetCount = fleet?.length ?? 0
  const allSelected = fleetCount > 0 && selected.size === fleetCount

  const onValid = handleSubmit(async (data) => {
    if (!aseguradora) return
    if (fleetCount === 0) {
      toast.error('La aseguradora no tiene vehículos en su flota')
      return
    }
    if (selected.size === 0) {
      setError('root.serverError', { type: 'validate', message: 'Seleccioná al menos un vehículo' })
      return
    }
    try {
      const res = await createPoliza.mutateAsync({
        aseguradoraId: aseguradora.id,
        renovation_date: data.renovation_date,
        expiration_date: data.expiration_date,
        number: data.number || undefined,
        files,
        // Sólo mandamos vehicle_ids si es un subconjunto; si están todos, el backend cubre la flota entera.
        vehicle_ids: allSelected ? undefined : [...selected],
      })
      toast.success('Póliza cargada', {
        description: `Se generaron ${res.meta.renovations} renovación(es).`,
      })
      onClose()
    } catch (err: any) {
      const msgs: string[] = err.response?.data?.errors ?? ['Error desconocido']
      setError('root.serverError', { type: 'server', message: msgs.join(' · ') })
      toast.error('No se pudo cargar la póliza')
    }
  })

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Cargar póliza</DialogTitle>
          <DialogDescription>
            {aseguradora?.name} · la vigencia se aplica a los vehículos seleccionados de la flota.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onValid} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="number">Número de póliza</Label>
            <Input id="number" placeholder="Opcional" {...register('number')} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="renovation_date">Vigencia desde</Label>
              <Input id="renovation_date" type="date" aria-invalid={!!errors.renovation_date} {...register('renovation_date')} />
              {errors.renovation_date && <p className="text-sm text-destructive">{errors.renovation_date.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="expiration_date">Vigencia hasta</Label>
              <Input id="expiration_date" type="date" aria-invalid={!!errors.expiration_date} {...register('expiration_date')} />
              {errors.expiration_date && <p className="text-sm text-destructive">{errors.expiration_date.message}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="files">Archivos</Label>
            <Input
              id="files"
              type="file"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
            {files.length > 0 && <p className="text-xs text-muted-foreground">{files.length} archivo(s) seleccionado(s)</p>}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Flota alcanzada ({selected.size}/{fleetCount})</Label>
              {fleetCount > 0 && (
                <button
                  type="button"
                  className="text-xs text-primary hover:underline"
                  onClick={() => setSelected(allSelected ? new Set() : new Set(fleet!.map((v) => v.id)))}
                >
                  {allSelected ? 'Destildar todos' : 'Tildar todos'}
                </button>
              )}
            </div>
            <div className="max-h-48 overflow-y-auto rounded-md border">
              {fleetCount === 0 ? (
                <p className="p-3 text-sm text-muted-foreground">
                  La aseguradora no tiene vehículos en su flota. Asigná vehículos antes de cargar una póliza.
                </p>
              ) : (
                fleet!.map((v) => (
                  <label key={v.id} className="flex cursor-pointer items-center gap-2 border-b px-3 py-2 text-sm last:border-0 hover:bg-accent">
                    <input type="checkbox" checked={selected.has(v.id)} onChange={() => toggle(v.id)} />
                    <span className="font-medium">{v.code}</span>
                    <span className="text-muted-foreground">
                      {v.domain ?? '—'}
                      {v.model ? ` · ${v.model}` : ''}
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>

          {errors.root?.serverError && (
            <div className="rounded bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {errors.root.serverError.message}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cerrar
            </Button>
            <Button type="submit" disabled={isSubmitting || fleetCount === 0}>
              {isSubmitting ? 'Cargando…' : 'Cargar póliza'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
