import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { DType } from '@/types'
import { useCompany, useSaveCompany } from './useCompanies'

const companySchema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  d_type: z.enum(['people', 'vehicles']),
  description: z.string().trim().optional().or(z.literal('')),
})
type CompanyForm = z.infer<typeof companySchema>

interface Props {
  companyId: number | null // null = nueva
  open: boolean
  onClose: () => void
  canEdit: boolean
  dType: DType // se fija por la sección (Personas/Vehículos); va como campo oculto
}

export function CompanyFormModal({ companyId, open, onClose, canEdit, dType }: Props) {
  const isEdit = companyId !== null
  const { data: company } = useCompany(isEdit ? companyId : null)
  const saveCompany = useSaveCompany()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CompanyForm>({
    resolver: zodResolver(companySchema),
    defaultValues: { name: '', d_type: dType, description: '' },
  })

  useEffect(() => {
    if (!open) return
    reset({
      name: company?.name ?? '',
      d_type: company?.d_type ?? dType,
      description: company?.description ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, company])

  const onValid = handleSubmit(async (data) => {
    try {
      const saved = await saveCompany.mutateAsync({ id: isEdit ? companyId! : undefined, company: data })
      toast.success(isEdit ? 'Empresa actualizada' : 'Empresa creada', { description: saved.name })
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
          <DialogTitle>{isEdit ? 'Editar empresa' : 'Nueva empresa'}</DialogTitle>
          <DialogDescription>Completá los datos de la empresa.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onValid} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" disabled={!canEdit} aria-invalid={!!errors.name} {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <input type="hidden" {...register('d_type')} />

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
