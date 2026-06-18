import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useExpirationType, useSaveExpirationType } from './useExpirationTypes'

const expirationTypeSchema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  days: z
    .union([z.literal(''), z.coerce.number().int().min(0, 'Debe ser 0 o mayor')])
    .optional(),
  description: z.string().trim().optional().or(z.literal('')),
})
type ExpirationTypeFormInput = z.input<typeof expirationTypeSchema>
type ExpirationTypeFormOutput = z.output<typeof expirationTypeSchema>

interface Props {
  recordId: number | null // null = nuevo
  open: boolean
  onClose: () => void
  canEdit: boolean
}

export function ExpirationTypeFormModal({ recordId, open, onClose, canEdit }: Props) {
  const isEdit = recordId !== null
  const { data: expirationType } = useExpirationType(isEdit ? recordId : null)
  const saveExpirationType = useSaveExpirationType()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ExpirationTypeFormInput, unknown, ExpirationTypeFormOutput>({
    resolver: zodResolver(expirationTypeSchema),
    defaultValues: { name: '', days: '', description: '' },
  })

  useEffect(() => {
    if (!open) return
    reset({
      name: expirationType?.name ?? '',
      days: expirationType?.days != null ? expirationType.days : '',
      description: expirationType?.description ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expirationType])

  const onValid = handleSubmit(async (data) => {
    try {
      const { days, ...rest } = data
      const payload: Partial<{ name: string; days: number; description: string }> = { ...rest }
      if (days !== '' && days !== undefined) payload.days = days
      const saved = await saveExpirationType.mutateAsync({
        id: isEdit ? recordId! : undefined,
        expiration_type: payload,
      })
      toast.success(isEdit ? 'Tipo de vencimiento actualizado' : 'Tipo de vencimiento creado', { description: saved.name })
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
          <DialogTitle>{isEdit ? 'Editar tipo de vencimiento' : 'Nuevo tipo de vencimiento'}</DialogTitle>
          <DialogDescription>Completá los datos del tipo de vencimiento.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onValid} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" disabled={!canEdit} aria-invalid={!!errors.name} {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="days">Días</Label>
            <Input id="days" type="number" min={0} disabled={!canEdit} aria-invalid={!!errors.days} {...register('days')} />
            {errors.days && <p className="text-sm text-destructive">{errors.days.message}</p>}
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
