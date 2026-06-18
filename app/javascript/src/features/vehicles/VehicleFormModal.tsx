import { useEffect, useMemo, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Trash2, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Combobox } from '@/components/ui/combobox'
import { useVehicle, useSaveVehicle, useDeleteVehicleImage } from './useVehicles'
import { useVehicleTypeOptions } from '@/features/vehicle_types/useVehicleTypes'
import { useVehicleModelOptions } from '@/features/vehicle_models/useVehicleModels'
import { useVehicleLocationOptions } from '@/features/vehicle_locations/useVehicleLocations'
import { useCompanyOptions } from '@/features/companies/useCompanies'

const vehicleSchema = z.object({
  code: z.string().trim().min(1, 'Código obligatorio'),
  domain: z.string().trim().optional().or(z.literal('')),
  chassis: z.string().trim().optional().or(z.literal('')),
  engine: z.string().trim().optional().or(z.literal('')),
  seats: z.string().trim().optional().or(z.literal('')),
  year: z.string().trim().optional().or(z.literal('')),
  observations: z.string().trim().optional().or(z.literal('')),
  vehicle_type_id: z.coerce.number().int().positive('Elegí un tipo'),
  vehicle_model_id: z.coerce.number().int().positive('Elegí un modelo'),
  vehicle_location_id: z.coerce.number().int().positive('Elegí una ubicación'),
  company_id: z.coerce.number().int().positive('Elegí una empresa'),
})
type VehicleForm = z.output<typeof vehicleSchema>

interface Props {
  vehicleId: number | null // null = nuevo
  open: boolean
  onClose: () => void
  canEdit: boolean
}

export function VehicleFormModal({ vehicleId, open, onClose, canEdit }: Props) {
  const isEdit = vehicleId !== null
  const { data: vehicle } = useVehicle(isEdit ? vehicleId : null)
  const saveVehicle = useSaveVehicle()
  const deleteImage = useDeleteVehicleImage()

  const { data: types = [] } = useVehicleTypeOptions()
  const { data: models = [] } = useVehicleModelOptions()
  const { data: locations = [] } = useVehicleLocationOptions()
  const { data: companies = [] } = useCompanyOptions('vehicles')

  const typeOptions = useMemo(() => types.map((t) => ({ value: t.id, label: t.name })), [types])
  const modelOptions = useMemo(
    () => models.map((m) => ({ value: m.id, label: `${m.vehicle_brand ? `${m.vehicle_brand.name} ` : ''}${m.name}` })),
    [models],
  )
  const locationOptions = useMemo(() => locations.map((l) => ({ value: l.id, label: l.name })), [locations])
  const companyOptions = useMemo(() => companies.map((c) => ({ value: c.id, label: c.name })), [companies])

  // Imágenes nuevas a subir (las existentes se manejan aparte, con borrado individual).
  const [newImages, setNewImages] = useState<File[]>([])

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof vehicleSchema>, unknown, VehicleForm>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: {
      code: '',
      domain: '',
      chassis: '',
      engine: '',
      seats: '',
      year: '',
      observations: '',
      vehicle_type_id: 0,
      vehicle_model_id: 0,
      vehicle_location_id: 0,
      company_id: 0,
    },
  })

  useEffect(() => {
    if (!open) return
    setNewImages([])
    reset({
      code: vehicle?.code ?? '',
      domain: vehicle?.domain ?? '',
      chassis: vehicle?.chassis ?? '',
      engine: vehicle?.engine ?? '',
      seats: vehicle?.seats ?? '',
      year: vehicle?.year != null ? String(vehicle.year) : '',
      observations: vehicle?.observations ?? '',
      vehicle_type_id: vehicle?.vehicle_type?.id ?? 0,
      vehicle_model_id: vehicle?.vehicle_model?.id ?? 0,
      vehicle_location_id: vehicle?.vehicle_location?.id ?? 0,
      company_id: vehicle?.company?.id ?? 0,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, vehicle])

  function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    setNewImages((prev) => [...prev, ...files])
    e.target.value = '' // permitir re-seleccionar el mismo archivo
  }

  const onValid = handleSubmit(async (data) => {
    try {
      const saved = await saveVehicle.mutateAsync({
        id: isEdit ? vehicleId! : undefined,
        vehicle: data,
        images: newImages,
      })
      toast.success(isEdit ? 'Vehículo actualizado' : 'Vehículo creado', { description: saved.code })
      onClose()
    } catch (err: any) {
      const msgs: string[] = err.response?.data?.errors ?? ['Error desconocido']
      setError('root.serverError', { type: 'server', message: msgs.join(' · ') })
      toast.error('No se pudo guardar')
    }
  })

  const fieldError = (msg?: string) => msg && <p className="text-sm text-destructive">{msg}</p>

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar vehículo' : 'Nuevo vehículo'}</DialogTitle>
          <DialogDescription>Completá los datos del vehículo y, opcionalmente, subí imágenes.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onValid} className="grid grid-cols-2 gap-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="code">Código</Label>
            <Input id="code" disabled={!canEdit} aria-invalid={!!errors.code} {...register('code')} />
            {fieldError(errors.code?.message)}
          </div>

          <div className="space-y-2">
            <Label htmlFor="domain">Dominio (patente)</Label>
            <Input id="domain" disabled={!canEdit} {...register('domain')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="company_id">Empresa</Label>
            <Controller
              control={control}
              name="company_id"
              render={({ field }) => (
                <Combobox
                  id="company_id"
                  options={companyOptions}
                  value={field.value as number}
                  onChange={field.onChange}
                  disabled={!canEdit}
                  invalid={!!errors.company_id}
                  placeholder="Elegí una empresa"
                  searchPlaceholder="Buscar empresa…"
                  emptyText="Sin empresas de flota"
                />
              )}
            />
            {fieldError(errors.company_id?.message)}
          </div>

          <div className="space-y-2">
            <Label htmlFor="vehicle_type_id">Tipo</Label>
            <Controller
              control={control}
              name="vehicle_type_id"
              render={({ field }) => (
                <Combobox
                  id="vehicle_type_id"
                  options={typeOptions}
                  value={field.value as number}
                  onChange={field.onChange}
                  disabled={!canEdit}
                  invalid={!!errors.vehicle_type_id}
                  placeholder="Elegí un tipo"
                  searchPlaceholder="Buscar tipo…"
                />
              )}
            />
            {fieldError(errors.vehicle_type_id?.message)}
          </div>

          <div className="space-y-2">
            <Label htmlFor="vehicle_model_id">Modelo (marca)</Label>
            <Controller
              control={control}
              name="vehicle_model_id"
              render={({ field }) => (
                <Combobox
                  id="vehicle_model_id"
                  options={modelOptions}
                  value={field.value as number}
                  onChange={field.onChange}
                  disabled={!canEdit}
                  invalid={!!errors.vehicle_model_id}
                  placeholder="Elegí un modelo"
                  searchPlaceholder="Buscar modelo o marca…"
                />
              )}
            />
            {fieldError(errors.vehicle_model_id?.message)}
          </div>

          <div className="space-y-2">
            <Label htmlFor="vehicle_location_id">Ubicación</Label>
            <Controller
              control={control}
              name="vehicle_location_id"
              render={({ field }) => (
                <Combobox
                  id="vehicle_location_id"
                  options={locationOptions}
                  value={field.value as number}
                  onChange={field.onChange}
                  disabled={!canEdit}
                  invalid={!!errors.vehicle_location_id}
                  placeholder="Elegí una ubicación"
                  searchPlaceholder="Buscar ubicación…"
                />
              )}
            />
            {fieldError(errors.vehicle_location_id?.message)}
          </div>

          <div className="space-y-2">
            <Label htmlFor="chassis">Chasis</Label>
            <Input id="chassis" disabled={!canEdit} {...register('chassis')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="engine">Motor</Label>
            <Input id="engine" disabled={!canEdit} {...register('engine')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="seats">Asientos</Label>
            <Input id="seats" disabled={!canEdit} {...register('seats')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="year">Año</Label>
            <Input id="year" type="number" disabled={!canEdit} {...register('year')} />
          </div>

          <div className="col-span-2 space-y-2">
            <Label htmlFor="observations">Observaciones</Label>
            <textarea
              id="observations"
              disabled={!canEdit}
              rows={2}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              {...register('observations')}
            />
          </div>

          {/* ----- Imágenes ----- */}
          <div className="col-span-2 space-y-2 border-t pt-4">
            <Label>Imágenes</Label>

            <div className="flex flex-wrap gap-3">
              {/* Existentes (solo en edición) */}
              {vehicle?.images?.map((img) => (
                <div key={img.id} className="relative size-24 overflow-hidden rounded-md border">
                  <img src={img.url} alt={img.filename} className="size-full object-cover" />
                  {canEdit && (
                    <button
                      type="button"
                      title="Borrar imagen"
                      onClick={() =>
                        deleteImage.mutate(
                          { vehicleId: vehicle.id, imageId: img.id },
                          { onSuccess: () => toast.success('Imagen borrada') },
                        )
                      }
                      className="absolute right-1 top-1 rounded-full bg-destructive/90 p-1 text-white hover:bg-destructive"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  )}
                </div>
              ))}

              {/* Nuevas seleccionadas (preview local) */}
              {newImages.map((file, i) => (
                <div key={i} className="relative size-24 overflow-hidden rounded-md border border-dashed">
                  <img src={URL.createObjectURL(file)} alt={file.name} className="size-full object-cover" />
                  <button
                    type="button"
                    title="Quitar"
                    onClick={() => setNewImages((prev) => prev.filter((_, idx) => idx !== i))}
                    className="absolute right-1 top-1 rounded-full bg-foreground/70 p-1 text-background"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}

              {canEdit && (
                <label className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-muted-foreground hover:bg-accent">
                  <Upload className="size-5" />
                  <span className="text-xs">Agregar</span>
                  <input type="file" accept="image/*" multiple className="hidden" onChange={onPickFiles} />
                </label>
              )}
            </div>
            {!isEdit && newImages.length > 0 && (
              <p className="text-xs text-muted-foreground">Las imágenes se subirán al guardar.</p>
            )}
          </div>

          {errors.root?.serverError && (
            <div className="col-span-2 rounded bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {errors.root.serverError.message}
            </div>
          )}

          <DialogFooter className="col-span-2">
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
