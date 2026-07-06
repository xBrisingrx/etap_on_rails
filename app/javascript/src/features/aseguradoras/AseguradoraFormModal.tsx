import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAseguradora, useSaveAseguradora } from './useAseguradoras'

const aseguradoraSchema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  description: z.string().trim().optional().or(z.literal('')),
})
type AseguradoraForm = z.infer<typeof aseguradoraSchema>

interface Props {
  aseguradoraId: number | null // null = nueva
  open: boolean
  onClose: () => void
  canEdit: boolean
}

export function AseguradoraFormModal({ aseguradoraId, open, onClose, canEdit }: Props) {
  const isEdit = aseguradoraId !== null
  const { data: aseguradora } = useAseguradora(isEdit ? aseguradoraId : null)
  const saveAseguradora = useSaveAseguradora()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AseguradoraForm>({
    resolver: zodResolver(aseguradoraSchema),
    defaultValues: { name: '', description: '' },
  })

  useEffect(() => {
    if (!open) return
    reset({
      name: aseguradora?.name ?? '',
      description: aseguradora?.description ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, aseguradora])

  const onValid = handleSubmit(async (data) => {
    try {
      const saved = await saveAseguradora.mutateAsync({ id: isEdit ? aseguradoraId! : undefined, aseguradora: data })
      toast.success(isEdit ? 'Aseguradora actualizada' : 'Aseguradora creada', { description: saved.name })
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
          <DialogTitle>{isEdit ? 'Editar aseguradora' : 'Nueva aseguradora'}</DialogTitle>
          <DialogDescription>Completá los datos de la aseguradora.</DialogDescription>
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
