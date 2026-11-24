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
import type { DType } from '@/types'
import { useDocument, useSaveDocument } from './useDocuments'
import { useDocumentCategoryOptions } from '@/features/document_categories/useDocumentCategories'
import { useExpirationTypeOptions } from '@/features/expiration_types/useExpirationTypes'

const documentSchema = z
  .object({
    name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
    d_type: z.enum(['people', 'vehicles']),
    document_category_id: z.coerce.number().int().positive('Elegí una categoría'),
    expiration_type_id: z.coerce.number().int().optional(),
    description: z.string().trim().optional().or(z.literal('')),
    expires: z.boolean(),
    days_of_validity: z.coerce.number().int().optional(),
    monthly_summary: z.boolean(),
    applies_to_all: z.boolean(),
    required_for_alta: z.boolean(),
    required_for_baja: z.boolean(),
    observations: z.string().trim().optional().or(z.literal('')),
    renewal_methodology: z.string().trim().optional().or(z.literal('')),
    start_date: z.string().optional().or(z.literal('')),
  })
  .refine((data) => !data.expires || (data.days_of_validity ?? 0) > 0, {
    path: ['days_of_validity'],
    message: 'Obligatorio si el documento vence',
  })
  .refine((data) => !data.expires || (data.expiration_type_id ?? 0) > 0, {
    path: ['expiration_type_id'],
    message: 'Elegí un período si el documento vence',
  })
type DocumentForm = z.output<typeof documentSchema>

interface Props {
  documentId: number | null // null = nuevo
  open: boolean
  onClose: () => void
  canEdit: boolean
  dType: DType // se fija por la sección (Personas/Vehículos); va como campo oculto
}

const inputClassName =
  'flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50'

export function DocumentFormModal({ documentId, open, onClose, canEdit, dType }: Props) {
  const isEdit = documentId !== null
  const { data: document } = useDocument(isEdit ? documentId : null)
  const saveDocument = useSaveDocument()
  const { data: categories = [] } = useDocumentCategoryOptions()
  const { data: expirationTypes = [] } = useExpirationTypeOptions()

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof documentSchema>, unknown, DocumentForm>({
    resolver: zodResolver(documentSchema),
    defaultValues: {
      name: '',
      d_type: dType,
      document_category_id: 0,
      expiration_type_id: 0,
      description: '',
      expires: false,
      days_of_validity: 1,
      monthly_summary: true,
      applies_to_all: false,
      required_for_alta: false,
      required_for_baja: false,
      observations: '',
      renewal_methodology: '',
      start_date: '',
    },
  })

  const expires = watch('expires')
  const expirationTypeId = watch('expiration_type_id')

  // Período seleccionado. "Otro" se modela con days 0/nulo (igual que el legacy):
  // sólo en ese caso los días de validez se editan a mano; los períodos fijos
  // (Anual, Mensual…) definen los días automáticamente y bloquean el campo.
  const selectedType = expirationTypes.find((e) => e.id === Number(expirationTypeId))
  const daysFixedByType = expires && !!selectedType?.days
  const daysEditable = canEdit && expires && !!selectedType && !selectedType.days

  // Al elegir un período fijo, sincroniza los días de validez con los del tipo.
  useEffect(() => {
    if (daysFixedByType && selectedType?.days) {
      setValue('days_of_validity', selectedType.days, { shouldValidate: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expirationTypeId, expires])

  useEffect(() => {
    if (!open) return
    reset({
      name: document?.name ?? '',
      d_type: document?.d_type ?? dType,
      document_category_id: document?.document_category?.id ?? 0,
      expiration_type_id: document?.expiration_type?.id ?? 0,
      description: document?.description ?? '',
      expires: document?.expires ?? false,
      days_of_validity: document?.days_of_validity ?? 1,
      monthly_summary: document?.monthly_summary ?? true,
      applies_to_all: document?.applies_to_all ?? false,
      required_for_alta: document?.required_for_alta ?? false,
      required_for_baja: document?.required_for_baja ?? false,
      observations: document?.observations ?? '',
      renewal_methodology: document?.renewal_methodology ?? '',
      start_date: document?.start_date ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, document])

  const onValid = handleSubmit(async (data) => {
    try {
      const saved = await saveDocument.mutateAsync({ id: isEdit ? documentId! : undefined, document: data })
      toast.success(isEdit ? 'Documento actualizado' : 'Documento creado', { description: saved.name })
      onClose()
    } catch (err: any) {
      const msgs: string[] = err.response?.data?.errors ?? ['Error desconocido']
      setError('root.serverError', { type: 'server', message: msgs.join(' · ') })
      toast.error('No se pudo guardar')
    }
  })

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar documento' : 'Nuevo documento'}</DialogTitle>
          <DialogDescription>Completá los datos del documento.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onValid} className="grid grid-cols-2 gap-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" disabled={!canEdit} aria-invalid={!!errors.name} {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <input type="hidden" {...register('d_type')} />

          <div className="space-y-2">
            <Label htmlFor="document_category_id">Categoría</Label>
            <Controller
              control={control}
              name="document_category_id"
              render={({ field }) => (
                <Combobox
                  id="document_category_id"
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                  value={field.value as number}
                  onChange={field.onChange}
                  disabled={!canEdit}
                  invalid={!!errors.document_category_id}
                  placeholder="Elegí una categoría"
                  searchPlaceholder="Buscar categoría…"
                  emptyText="Sin categorías"
                />
              )}
            />
            {errors.document_category_id && (
              <p className="text-sm text-destructive">{errors.document_category_id.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descripción</Label>
            <Input id="description" disabled={!canEdit} {...register('description')} />
          </div>

          <div className="flex items-center gap-2 pt-7">
            <input id="expires" type="checkbox" disabled={!canEdit} {...register('expires')} />
            <Label htmlFor="expires">¿Vence?</Label>
          </div>

          <div className="space-y-2">
            <Label htmlFor="days_of_validity">Días de validez</Label>
            <Input
              id="days_of_validity"
              type="number"
              disabled={!daysEditable}
              aria-invalid={!!errors.days_of_validity}
              {...register('days_of_validity')}
            />
            {daysFixedByType && <p className="text-xs text-muted-foreground">Definido por el período seleccionado.</p>}
            {errors.days_of_validity && <p className="text-sm text-destructive">{errors.days_of_validity.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="expiration_type_id">Período de vencimiento</Label>
            <Controller
              control={control}
              name="expiration_type_id"
              render={({ field }) => (
                <Combobox
                  id="expiration_type_id"
                  options={expirationTypes.map((e) => ({
                    value: e.id,
                    label: e.days != null ? `${e.name} (${e.days}d)` : e.name,
                  }))}
                  value={field.value as number}
                  onChange={field.onChange}
                  disabled={!canEdit || !expires}
                  invalid={!!errors.expiration_type_id}
                  placeholder={expires ? 'Elegí un período' : 'No vence'}
                  searchPlaceholder="Buscar período…"
                  emptyText="Sin tipos"
                />
              )}
            />
            {errors.expiration_type_id && (
              <p className="text-sm text-destructive">{errors.expiration_type_id.message}</p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-7">
            <input id="monthly_summary" type="checkbox" disabled={!canEdit} {...register('monthly_summary')} />
            <Label htmlFor="monthly_summary">Incluir en resumen mensual</Label>
          </div>

          <div className="space-y-2">
            <Label htmlFor="start_date">Fecha de inicio</Label>
            <Input id="start_date" type="date" disabled={!canEdit} {...register('start_date')} />
          </div>

          <div className="col-span-2 space-y-1">
            <div className="flex items-center gap-2">
              <input id="applies_to_all" type="checkbox" disabled={!canEdit} {...register('applies_to_all')} />
              <Label htmlFor="applies_to_all">Aplica a todos</Label>
            </div>
            <p className="text-xs text-muted-foreground">
              Se asigna automáticamente a {dType === 'people' ? 'todas las personas' : 'todos los vehículos'} (actuales y
              futuros). {isEdit && 'Al activarlo se asigna a los que ya existen; desactivarlo no quita las asignaciones.'}
            </p>
          </div>

          {/* Requisitos de proceso: aplica a personas y vehículos por igual. */}
          <div className="col-span-2 space-y-2 rounded-md border p-3">
            <p className="text-sm font-medium">Requisitos de alta y baja</p>

            <div className="flex items-center gap-2">
              <input id="required_for_alta" type="checkbox" disabled={!canEdit} {...register('required_for_alta')} />
              <Label htmlFor="required_for_alta">Necesario para el alta</Label>
            </div>

            <div className="flex items-center gap-2">
              <input id="required_for_baja" type="checkbox" disabled={!canEdit} {...register('required_for_baja')} />
              <Label htmlFor="required_for_baja">Necesario para la baja</Label>
            </div>

            <p className="text-xs text-muted-foreground">
              {dType === 'people' ? 'La persona queda' : 'El vehículo queda'} “en proceso” hasta tener este documento al
              día. Se le asigna al darlo de alta o de baja, y rige desde ahora:{' '}
              {dType === 'people' ? 'las personas' : 'los vehículos'} ya registrados no se ven afectados.
            </p>
          </div>

          <div className="col-span-2 space-y-2">
            <Label htmlFor="observations">Observaciones</Label>
            <textarea id="observations" rows={3} disabled={!canEdit} className={inputClassName} {...register('observations')} />
          </div>

          <div className="col-span-2 space-y-2">
            <Label htmlFor="renewal_methodology">Metodología de renovación</Label>
            <textarea
              id="renewal_methodology"
              rows={3}
              disabled={!canEdit}
              className={inputClassName}
              {...register('renewal_methodology')}
            />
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
