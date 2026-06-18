import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useDocumentCategory, useSaveDocumentCategory } from './useDocumentCategories'

const documentCategorySchema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  description: z.string().trim().optional().or(z.literal('')),
})
type DocumentCategoryForm = z.infer<typeof documentCategorySchema>

interface Props {
  recordId: number | null // null = nuevo
  open: boolean
  onClose: () => void
  canEdit: boolean
}

export function DocumentCategoryFormModal({ recordId, open, onClose, canEdit }: Props) {
  const isEdit = recordId !== null
  const { data: documentCategory } = useDocumentCategory(isEdit ? recordId : null)
  const saveDocumentCategory = useSaveDocumentCategory()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DocumentCategoryForm>({
    resolver: zodResolver(documentCategorySchema),
    defaultValues: { name: '', description: '' },
  })

  useEffect(() => {
    if (!open) return
    reset({
      name: documentCategory?.name ?? '',
      description: documentCategory?.description ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, documentCategory])

  const onValid = handleSubmit(async (data) => {
    try {
      const saved = await saveDocumentCategory.mutateAsync({ id: isEdit ? recordId! : undefined, document_category: data })
      toast.success(isEdit ? 'Categoría de documento actualizada' : 'Categoría de documento creada', { description: saved.name })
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
          <DialogTitle>{isEdit ? 'Editar categoría de documento' : 'Nueva categoría de documento'}</DialogTitle>
          <DialogDescription>Completá los datos de la categoría de documento.</DialogDescription>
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
