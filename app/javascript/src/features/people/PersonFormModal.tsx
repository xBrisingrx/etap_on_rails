import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { FileText } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Combobox } from '@/components/ui/combobox'
import { useCompanyOptions } from '@/features/companies/useCompanies'
import { usePerson, useSavePerson } from './usePeople'

const personSchema = z.object({
  file: z.coerce.number().int().positive('Legajo obligatorio'),
  name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  last_name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  dni: z.string().trim().optional().or(z.literal('')),
  tramit_number: z.string().trim().optional().or(z.literal('')),
  cuil: z.string().trim().optional().or(z.literal('')),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  birth_date: z.string().optional().or(z.literal('')),
  nationality: z.string().trim().optional().or(z.literal('')),
  direction: z.string().trim().optional().or(z.literal('')),
  phone: z.string().trim().optional().or(z.literal('')),
  start_activity: z.string().optional().or(z.literal('')),
  company_id: z.coerce.number().int().positive('Elegí una empresa'),
})
type PersonForm = z.output<typeof personSchema>

interface Props {
  personId: number | null // null = nueva
  open: boolean
  onClose: () => void
  canEdit: boolean
}

export function PersonFormModal({ personId, open, onClose, canEdit }: Props) {
  const isEdit = personId !== null
  const { data: person } = usePerson(isEdit ? personId : null)
  const { data: companies } = useCompanyOptions('people')
  const savePerson = useSavePerson()

  const [files, setFiles] = useState<{ dni_file: File | null; cuil_file: File | null; start_activity_file: File | null }>(
    { dni_file: null, cuil_file: null, start_activity_file: null },
  )

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof personSchema>, unknown, PersonForm>({
    resolver: zodResolver(personSchema),
    defaultValues: {
      file: 0,
      name: '',
      last_name: '',
      dni: '',
      cuil: '',
      email: '',
      birth_date: '',
      nationality: '',
      direction: '',
      phone: '',
      start_activity: '',
      company_id: 0,
    },
  })

  useEffect(() => {
    if (!open) return
    setFiles({ dni_file: null, cuil_file: null, start_activity_file: null })
    reset({
      file: person?.file ?? ('' as unknown as number),
      name: person?.name ?? '',
      last_name: person?.last_name ?? '',
      dni: person?.dni ?? '',
      tramit_number: person?.tramit_number != null ? String(person.tramit_number) : '',
      cuil: person?.cuil ?? '',
      email: person?.email ?? '',
      birth_date: person?.birth_date ?? '',
      nationality: person?.nationality ?? '',
      direction: person?.direction ?? '',
      phone: person?.phone ?? '',
      start_activity: person?.start_activity ?? '',
      company_id: person?.company?.id ?? 0,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, person])

  // En alta, preseleccionar la primera empresa cuando llegan las options.
  useEffect(() => {
    if (!open || isEdit) return
    if (person?.company?.id) return
    if (companies && companies.length > 0) {
      setValue('company_id', companies[0].id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isEdit, companies])

  const onValid = handleSubmit(async (data) => {
    try {
      const saved = await savePerson.mutateAsync({ id: isEdit ? personId! : undefined, person: data, files })
      toast.success(isEdit ? 'Persona actualizada' : 'Persona creada', { description: saved.fullname })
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
          <DialogTitle>{isEdit ? 'Editar persona' : 'Nueva persona'}</DialogTitle>
          <DialogDescription>Completá los datos de la persona.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onValid} className="grid grid-cols-2 gap-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="file">Legajo</Label>
            <Input
              id="file"
              type="number"
              disabled={!canEdit}
              aria-invalid={!!errors.file}
              {...register('file')}
            />
            {errors.file && <p className="text-sm text-destructive">{errors.file.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="company_id">Empresa</Label>
            <Controller
              control={control}
              name="company_id"
              render={({ field }) => (
                <Combobox
                  id="company_id"
                  options={(companies ?? []).map((c) => ({ value: c.id, label: c.name }))}
                  value={field.value as number}
                  onChange={field.onChange}
                  disabled={!canEdit}
                  invalid={!!errors.company_id}
                  placeholder="Elegí una empresa"
                  searchPlaceholder="Buscar empresa…"
                  emptyText="Sin empresas"
                />
              )}
            />
            {errors.company_id && <p className="text-sm text-destructive">{errors.company_id.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" disabled={!canEdit} aria-invalid={!!errors.name} {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="last_name">Apellido</Label>
            <Input id="last_name" disabled={!canEdit} aria-invalid={!!errors.last_name} {...register('last_name')} />
            {errors.last_name && <p className="text-sm text-destructive">{errors.last_name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="dni">DNI</Label>
            <Input id="dni" disabled={!canEdit} {...register('dni')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tramit_number">Nº de trámite</Label>
            <Input id="tramit_number" type="number" disabled={!canEdit} {...register('tramit_number')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="cuil">CUIL</Label>
            <Input id="cuil" disabled={!canEdit} {...register('cuil')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" disabled={!canEdit} aria-invalid={!!errors.email} {...register('email')} />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="birth_date">Fecha de nacimiento</Label>
            <Input id="birth_date" type="date" disabled={!canEdit} {...register('birth_date')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="nationality">Nacionalidad</Label>
            <Input id="nationality" disabled={!canEdit} {...register('nationality')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="direction">Dirección</Label>
            <Input id="direction" disabled={!canEdit} {...register('direction')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Teléfono</Label>
            <Input id="phone" disabled={!canEdit} {...register('phone')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="start_activity">Inicio de actividad</Label>
            <Input id="start_activity" type="date" disabled={!canEdit} {...register('start_activity')} />
          </div>

          {/* ----- Archivos ----- */}
          <div className="col-span-2 space-y-2 border-t pt-4">
            <Label>Archivos</Label>
            <div className="grid grid-cols-3 gap-4">
              {(
                [
                  ['dni_file', 'DNI', person?.dni_file],
                  ['cuil_file', 'CUIL', person?.cuil_file],
                  ['start_activity_file', 'Inicio de actividad', person?.start_activity_file],
                ] as const
              ).map(([key, label, current]) => (
                <div key={key} className="space-y-1">
                  <Label className="text-xs text-muted-foreground">{label}</Label>
                  {current ? (
                    <a
                      href={current.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 truncate text-xs text-primary hover:underline"
                      title={current.filename}
                    >
                      <FileText className="size-3 shrink-0" /> {current.filename}
                    </a>
                  ) : (
                    <p className="text-xs text-muted-foreground">Sin archivo</p>
                  )}
                  {canEdit && (
                    <input
                      type="file"
                      onChange={(e) => setFiles((p) => ({ ...p, [key]: e.target.files?.[0] ?? null }))}
                      className="block w-full text-xs file:mr-2 file:rounded file:border-0 file:bg-secondary file:px-2 file:py-1 file:text-xs"
                    />
                  )}
                  {files[key] && <p className="text-xs text-muted-foreground">Nuevo: {files[key]!.name}</p>}
                </div>
              ))}
            </div>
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
