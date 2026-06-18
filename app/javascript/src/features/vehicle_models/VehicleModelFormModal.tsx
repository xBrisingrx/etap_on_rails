import { useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Combobox } from '@/components/ui/combobox'
import { useVehicleBrandOptions } from '@/features/vehicle_brands/useVehicleBrands'
import { useVehicleModel, useSaveVehicleModel } from './useVehicleModels'

const schema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  description: z.string().trim().optional().or(z.literal('')),
  vehicle_brand_id: z.coerce.number().int().positive('Elegí una marca'),
})
type VehicleModelForm = z.output<typeof schema>

interface Props {
  recordId: number | null // null = nuevo
  open: boolean
  onClose: () => void
  canEdit: boolean
}

export function VehicleModelFormModal({ recordId, open, onClose, canEdit }: Props) {
  const isEdit = recordId !== null
  const { data: record } = useVehicleModel(isEdit ? recordId : null)
  const { data: brands } = useVehicleBrandOptions()
  const saveVehicleModel = useSaveVehicleModel()

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof schema>, unknown, VehicleModelForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      description: '',
      vehicle_brand_id: 0,
    },
  })

  useEffect(() => {
    if (!open) return
    reset({
      name: record?.name ?? '',
      description: record?.description ?? '',
      vehicle_brand_id: record?.vehicle_brand?.id ?? 0,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, record])

  // En alta, preseleccionar la primera marca cuando llegan las options.
  useEffect(() => {
    if (!open || isEdit) return
    if (record?.vehicle_brand?.id) return
    if (brands && brands.length > 0) {
      setValue('vehicle_brand_id', brands[0].id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isEdit, brands])

  const onValid = handleSubmit(async (data) => {
    try {
      const saved = await saveVehicleModel.mutateAsync({
        id: isEdit ? recordId! : undefined,
        vehicle_model: data,
      })
      toast.success(isEdit ? 'Modelo actualizado' : 'Modelo creado', { description: saved.name })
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
          <DialogTitle>{isEdit ? 'Editar modelo' : 'Nuevo modelo'}</DialogTitle>
          <DialogDescription>Completá los datos del modelo.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onValid} className="grid grid-cols-1 gap-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="vehicle_brand_id">Marca</Label>
            <Controller
              control={control}
              name="vehicle_brand_id"
              render={({ field }) => (
                <Combobox
                  id="vehicle_brand_id"
                  options={(brands ?? []).map((b) => ({ value: b.id, label: b.name }))}
                  value={field.value as number}
                  onChange={field.onChange}
                  disabled={!canEdit}
                  invalid={!!errors.vehicle_brand_id}
                  placeholder="Elegí una marca"
                  searchPlaceholder="Buscar marca…"
                  emptyText="Sin marcas"
                />
              )}
            />
            {errors.vehicle_brand_id && <p className="text-sm text-destructive">{errors.vehicle_brand_id.message}</p>}
          </div>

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
