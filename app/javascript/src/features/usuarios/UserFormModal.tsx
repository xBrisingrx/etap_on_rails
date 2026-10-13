import { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'

import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSaveUser } from './useUsers'
import type { User } from '@/types'

// Schemas separados según el modo. La validación de password cambia:
//  - alta: obligatoria, mínimo 6 caracteres
//  - edición: opcional; si la dejan vacía, no se cambia
//
// El factory recibe `isEdit` y devuelve el schema adecuado. Calcularlo
// con useMemo (abajo en el componente) evita recrearlo en cada render.
function buildUserSchema(isEdit: boolean) {
  // Validador reutilizable para el username (mismo regex que en el backend).
  const username = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,30}$/, 'Solo minúsculas, números y guión bajo (3-30)')

  // z.string().email() valida formato de email. Si está vacío zod lo marca
  // como "Required" — eso es lo que queremos porque el email es obligatorio.
  const base = {
    name: z.string().trim().min(2, 'Mínimo 2 caracteres'),
    email_address: z.string().trim().toLowerCase().email('Email no válido'),
    role: z.enum(['user', 'admin', 'portero']),
  }

  if (isEdit) {
    // En edición: sin username (no se envía), password opcional pero si
    // viene tiene que tener mínimo 6.
    return z.object({
      ...base,
      // .or(z.literal('')) acepta string vacío → más tarde lo eliminamos antes de enviar.
      password: z.string().min(6, 'Mínimo 6 caracteres').or(z.literal('')),
    })
  }
  // En alta: username obligatorio, password obligatorio.
  return z.object({
    ...base,
    username,
    password: z.string().min(6, 'Mínimo 6 caracteres'),
  })
}

// Para que TypeScript no se confunda, usamos un tipo "amplio" que cubre
// los dos modos. Los campos opcionales se marcan con `?`.
type FormData = {
  name: string
  email_address: string
  role: 'user' | 'admin' | 'portero'
  password: string
  username?: string
}

interface Props {
  user: User | null // null = nuevo
  open: boolean
  onClose: () => void
}

export function UserFormModal({ user, open, onClose }: Props) {
  const isEdit = user !== null
  const save = useSaveUser()

  // useMemo memoiza el schema: solo se recrea si cambia isEdit. Como
  // zodResolver(schema) referencia este objeto, conviene mantenerlo estable.
  const schema = useMemo(() => buildUserSchema(isEdit), [isEdit])

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    // `as any` porque el resolver tipa internamente según el modo —
    // mantenemos un FormData común para simplificar el componente.
    resolver: zodResolver(schema) as any,
    defaultValues: { name: '', email_address: '', role: 'user', password: '', username: '' },
  })

  useEffect(() => {
    if (open) {
      reset({
        name: user?.name ?? '',
        email_address: user?.email_address ?? '',
        role: user?.role ?? 'user',
        username: user?.username ?? '',
        password: '',
      })
    }
  }, [open, user, reset])

  const onValid = handleSubmit(async (data) => {
    try {
      // Construyo el payload a enviar:
      //  - En edición saco username (no se permite cambiar) y, si la
      //    password está vacía, también la saco para no resetearla.
      const payload: any = {
        name: data.name,
        email_address: data.email_address,
        role: data.role,
      }
      if (!isEdit) payload.username = data.username
      if (data.password) payload.password = data.password

      const saved = await save.mutateAsync({ id: user?.id, user: payload })
      toast.success(isEdit ? 'Usuario actualizado' : 'Usuario creado', { description: saved.name })
      onClose()
    } catch (err: any) {
      const msgs: string[] = err.response?.data?.errors ?? ['Error desconocido']
      setError('root.serverError', { type: 'server', message: msgs.join(' · ') })
      toast.error('No se pudo guardar')
    }
  })

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar usuario' : 'Nuevo usuario'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Modificá los datos del usuario. El nombre de usuario no se puede cambiar. Dejá la contraseña en blanco para no cambiarla.'
              : 'Completá los datos del nuevo usuario. El nombre de usuario será fijo y no podrá modificarse después.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onValid} className="space-y-4" id="user-form" noValidate>
          <div className="space-y-2">
            <Label htmlFor="u-name">Nombre</Label>
            <Input id="u-name" aria-invalid={!!errors.name} {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="u-username">
              Nombre de usuario {isEdit && <span className="text-xs text-muted-foreground">(no editable)</span>}
            </Label>
            {/* En edición lo mostramos en disabled. Para evitar enviar el valor,
                no lo registramos cuando isEdit y lo descartamos en onValid. */}
            <Input
              id="u-username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="ej: jperez"
              disabled={isEdit}
              aria-invalid={!!errors.username}
              {...(isEdit ? {} : register('username'))}
              // En edición mostramos el valor del user (controlado manualmente
              // porque no está registrado).
              defaultValue={isEdit ? user?.username : undefined}
            />
            {errors.username && <p className="text-sm text-destructive">{errors.username.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="u-email">Email</Label>
            <Input id="u-email" type="email" aria-invalid={!!errors.email_address} {...register('email_address')} />
            {errors.email_address && <p className="text-sm text-destructive">{errors.email_address.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="u-role">Rol</Label>
            {/* register también funciona con <select> nativo. */}
            <select
              id="u-role"
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm capitalize"
              {...register('role')}
            >
              <option value="user">user (solo lectura)</option>
              <option value="admin">admin (CRUD completo)</option>
              <option value="portero">portero (solo control de acceso)</option>
            </select>
            {errors.role && <p className="text-sm text-destructive">{errors.role.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="u-password">{isEdit ? 'Nueva contraseña (opcional)' : 'Contraseña'}</Label>
            <Input
              id="u-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              {...register('password')}
            />
            {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
          </div>

          {errors.root?.serverError && (
            <div className="rounded bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {errors.root.serverError.message}
            </div>
          )}
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="user-form" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando…' : 'Guardar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
