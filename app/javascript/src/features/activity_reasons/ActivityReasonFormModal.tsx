import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { DType, ActivityKind } from '@/types'
import { useActivityReason, useSaveActivityReason } from './useActivityReasons'

const activityReasonSchema = z.object({
  reason: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  description: z.string().trim().optional().or(z.literal('')),
})
type ActivityReasonFormInput = z.input<typeof activityReasonSchema>
type ActivityReasonFormOutput = z.output<typeof activityReasonSchema>

interface Props {
  recordId: number | null // null = nuevo
  dType: DType
  kind: ActivityKind // tipo de movimiento del motivo (alta/baja)
  open: boolean
  onClose: () => void
  canEdit: boolean
}

export function ActivityReasonFormModal({ recordId, dType, kind, open, onClose, canEdit }: Props) {
  const isEdit = recordId !== null
  const { data: activityReason } = useActivityReason(isEdit ? recordId : null)
  const saveActivityReason = useSaveActivityReason()
  const kindLabel = kind === 'baja' ? 'baja' : 'alta'

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ActivityReasonFormInput, unknown, ActivityReasonFormOutput>({
    resolver: zodResolver(activityReasonSchema),
    defaultValues: { reason: '', description: '' },
  })

  useEffect(() => {
    if (!open) return
    reset({
      reason: activityReason?.reason ?? '',
      description: activityReason?.description ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activityReason])

  const onValid = handleSubmit(async (data) => {
    try {
      const saved = await saveActivityReason.mutateAsync({
        id: isEdit ? recordId! : undefined,
        activity_reason: isEdit ? data : { ...data, d_type: dType, kind },
      })
      toast.success(isEdit ? 'Motivo actualizado' : 'Motivo creado', { description: saved.reason })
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
          <DialogTitle>{isEdit ? 'Editar motivo' : `Nuevo motivo de ${kindLabel}`}</DialogTitle>
          <DialogDescription>Completá los datos del motivo de {kindLabel}.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onValid} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="reason">Motivo</Label>
            <Input id="reason" disabled={!canEdit} aria-invalid={!!errors.reason} {...register('reason')} />
            {errors.reason && <p className="text-sm text-destructive">{errors.reason.message}</p>}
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
