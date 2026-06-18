import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useVehicleLocation, useSaveVehicleLocation } from './useVehicleLocations'

const vehicleLocationSchema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  description: z.string().trim().optional().or(z.literal('')),
})
type VehicleLocationForm = z.infer<typeof vehicleLocationSchema>

interface Props {
  recordId: number | null // null = nueva
  open: boolean
  onClose: () => void
  canEdit: boolean
}

export function VehicleLocationFormModal({ recordId, open, onClose, canEdit }: Props) {
  const isEdit = recordId !== null
  const { data: vehicleLocation } = useVehicleLocation(isEdit ? recordId : null)
  const saveVehicleLocation = useSaveVehicleLocation()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<VehicleLocationForm>({
    resolver: zodResolver(vehicleLocationSchema),
    defaultValues: { name: '', description: '' },
  })

  useEffect(() => {
    if (!open) return
    reset({
      name: vehicleLocation?.name ?? '',
      description: vehicleLocation?.description ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, vehicleLocation])

  const onValid = handleSubmit(async (data) => {
    try {
      const saved = await saveVehicleLocation.mutateAsync({ id: isEdit ? recordId! : undefined, vehicle_location: data })
      toast.success(isEdit ? 'Ubicación actualizada' : 'Ubicación creada', { description: saved.name })
      onClose()
    } catch (err: any) {
      const msgs: string[] = err.response?.data?.errors ?? ['Error desconocido']
      setError('root.serverError', { type: 'server', message: msgs.join(' · ') })
      toast.error('No se pudo guardar')
    }
  })

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar ubicación' : 'Nueva ubicación'}</DialogTitle>
          <DialogDescription>Completá los datos de la ubicación.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onValid} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" disabled={!canEdit} aria-invalid={!!errors.name} {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descripción</Label>
            <Input id="description" disabled={!canEdit} {...register('description')} />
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
            {canEdit && (
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Guardando…' : 'Guardar'}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
