import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Combobox } from '@/components/ui/combobox'
import type { DType } from '@/types'
import { useProfile, useSaveProfile } from './useProfiles'
import { useProfileDocuments, useAddProfileDocument, useRemoveProfileDocument } from './useProfileDocuments'
import { useDocumentOptions } from '@/features/documents/useDocuments'

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  code: z.string().regex(/^\d{1,4}$/, 'Solo números (hasta 4 dígitos)'),
  d_type: z.enum(['people', 'vehicles']),
  description: z.string().trim().optional().or(z.literal('')),
  start_date: z.string().optional().or(z.literal('')),
  end_date: z.string().optional().or(z.literal('')),
})
type ProfileForm = z.infer<typeof profileSchema>

interface Props {
  profileId: number | null // null = nuevo
  open: boolean
  onClose: () => void
  canEdit: boolean
  dType: DType // se fija por la sección (Personas/Vehículos); va como campo oculto
}

export function ProfileFormModal({ profileId, open, onClose, canEdit, dType }: Props) {
  const isEdit = profileId !== null
  const { data: profile } = useProfile(isEdit ? profileId : null)
  const saveProfile = useSaveProfile()

  // ----- Documentos del perfil -----
  const { data: profileDocs = [] } = useProfileDocuments(isEdit ? profileId : null)
  const { data: documents = [] } = useDocumentOptions(dType)
  const addDoc = useAddProfileDocument()
  const removeDoc = useRemoveProfileDocument()
  const [selectedDoc, setSelectedDoc] = useState<number | ''>('')
  const [docStartDate, setDocStartDate] = useState('')

  // Documentos disponibles = los de este d_type que el perfil aún no tiene asignados.
  const availableDocs = useMemo(() => {
    const assigned = new Set(profileDocs.map((dp) => dp.document.id))
    return documents.filter((d) => !assigned.has(d.id)).map((d) => ({ value: d.id, label: d.name }))
  }, [documents, profileDocs])

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', code: '', d_type: dType, description: '', start_date: '', end_date: '' },
  })

  useEffect(() => {
    if (!open) return
    setSelectedDoc('')
    setDocStartDate('')
    reset({
      name: profile?.name ?? '',
      code: profile?.code ?? '',
      d_type: profile?.d_type ?? dType,
      description: profile?.description ?? '',
      start_date: profile?.start_date ?? '',
      end_date: profile?.end_date ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, profile])

  const onValid = handleSubmit(async (data) => {
    try {
      const saved = await saveProfile.mutateAsync({ id: isEdit ? profileId! : undefined, profile: data })
      toast.success(isEdit ? 'Perfil actualizado' : 'Perfil creado', { description: saved.name })
      onClose()
    } catch (err: any) {
      const msgs: string[] = err.response?.data?.errors ?? ['Error desconocido']
      setError('root.serverError', { type: 'server', message: msgs.join(' · ') })
      toast.error('No se pudo guardar')
    }
  })

  function onAddDoc() {
    if (!profileId || !selectedDoc) return
    addDoc.mutate(
      { profileId, document_id: Number(selectedDoc), start_date: docStartDate || undefined },
      {
        onSuccess: (dp) => {
          toast.success('Documento asignado', { description: dp.document.name })
          setSelectedDoc('')
          setDocStartDate('')
        },
        onError: (err: any) => {
          const msgs: string[] = err.response?.data?.errors ?? ['No se pudo asignar']
          toast.error(msgs.join(' · '))
        },
      },
    )
  }

  function onRemoveDoc(dp: { id: number; document: { name: string } }) {
    if (!profileId) return
    if (!confirm(`¿Quitar el documento "${dp.document.name}" del perfil?`)) return
    removeDoc.mutate(
      { profileId, id: dp.id },
      {
        onSuccess: () => toast.success('Documento quitado', { description: dp.document.name }),
        onError: () => toast.error('No se pudo quitar'),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar perfil' : 'Nuevo perfil'}</DialogTitle>
          <DialogDescription>Completá los datos del perfil y administrá sus documentos.</DialogDescription>
        </DialogHeader>

        <form id="profile-form" onSubmit={onValid} className="grid grid-cols-2 gap-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" disabled={!canEdit} aria-invalid={!!errors.name} {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="code">Código</Label>
            <Input id="code" disabled={!canEdit} aria-invalid={!!errors.code} {...register('code')} />
            {errors.code && <p className="text-sm text-destructive">{errors.code.message}</p>}
          </div>

          <input type="hidden" {...register('d_type')} />

          <div className="col-span-2 space-y-2">
            <Label htmlFor="description">Descripción</Label>
            <Input id="description" disabled={!canEdit} {...register('description')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="start_date">Inicio de vigencia</Label>
            <Input id="start_date" type="date" disabled={!canEdit} {...register('start_date')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="end_date">Fin de vigencia</Label>
            <Input id="end_date" type="date" disabled={!canEdit} {...register('end_date')} />
          </div>

          {errors.root?.serverError && (
            <div className="col-span-2 rounded bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {errors.root.serverError.message}
            </div>
          )}
        </form>

        {/* ----- Documentos del perfil (solo al editar) ----- */}
        {isEdit && profile && (
          <div className="space-y-3 border-t pt-4">
            <h3 className="font-medium">Documentos del perfil ({profileDocs.length})</h3>

            <div className="space-y-2">
              {profileDocs.length === 0 && (
                <p className="text-sm text-muted-foreground">Sin documentos asignados.</p>
              )}
              {profileDocs.map((dp) => (
                <div key={dp.id} className="flex items-center justify-between rounded border bg-muted/30 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{dp.document.name}</span>
                    {dp.start_date && (
                      <Badge variant="secondary" className="font-normal">
                        desde {dp.start_date}
                      </Badge>
                    )}
                  </div>
                  {canEdit && (
                    <Button type="button" size="icon" variant="ghost" title="Quitar" onClick={() => onRemoveDoc(dp)}>
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            {canEdit && (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Combobox
                    options={availableDocs}
                    value={selectedDoc}
                    onChange={(v) => setSelectedDoc(Number(v))}
                    placeholder="Elegí un documento"
                    searchPlaceholder="Buscar documento…"
                    emptyText="Sin documentos disponibles"
                  />
                </div>
                <Input
                  type="date"
                  value={docStartDate}
                  onChange={(e) => setDocStartDate(e.target.value)}
                  className="w-40"
                  title="Inicio (opcional)"
                />
                <Button type="button" onClick={onAddDoc} disabled={!selectedDoc || addDoc.isPending}>
                  <Plus className="size-4" /> Agregar
                </Button>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
          {canEdit && (
            <Button type="submit" form="profile-form" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando…' : 'Guardar'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
