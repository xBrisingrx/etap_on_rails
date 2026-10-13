import { useEffect, useState } from 'react'
import { Users, Car, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/lib/auth'
import { useExpiredNews } from './useExpiredNews'
import type { DType, ExpiredNewsRow } from '@/types'
import { cn } from '@/lib/utils'

// Día en que el modal se mostró por última vez, por usuario.
// Va en localStorage (no sessionStorage) porque tiene que sobrevivir al cierre
// de la pestaña y del navegador: la sesión queda abierta y lo que importa es
// que aparezca en la primera carga de la jornada siguiente.
const lastShownKey = (userId: number) => `etap:news-last-shown:${userId}`

// Fecha local en YYYY-MM-DD. A propósito no usamos toISOString(), que da UTC:
// acá son las 21:00 y ya sería "mañana", así que el día no coincidiría con la
// jornada laboral.
function today() {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

// Primera vez en el día. Un valor ausente o ilegible no coincide con hoy, así
// que cuenta como pendiente.
function firstTimeToday(userId: number) {
  return localStorage.getItem(lastShownKey(userId)) !== today()
}

function NewsTable({ rows, unit }: { rows: ExpiredNewsRow[]; unit: string }) {
  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Sin {unit} con más de un documento vencido.</p>
  }

  return (
    // El scroll vive acá: el encabezado queda fijo y el cuerpo se desplaza.
    <div className="max-h-[50vh] overflow-y-auto rounded-md border">
      <Table>
        <TableHeader className="sticky top-0 z-10 bg-background shadow-[inset_0_-1px_0_var(--border)]">
          <TableRow>
            <TableHead>Nombre</TableHead>
            <TableHead className="w-40 text-right">Documentos vencidos</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="font-medium">{row.label}</TableCell>
              <TableCell className="text-right">
                <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
                  {row.expired}
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function NewsDialog() {
  const { user, justLoggedIn, consumeJustLoggedIn } = useAuth()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<DType>('people')

  // Se decide una sola vez, al montar: recién iniciada la sesión, o primera
  // carga del día. Si no corresponde, el endpoint no se pide.
  const [shouldCheck] = useState(() => (user ? justLoggedIn || firstTimeToday(user.id) : false))

  const { data } = useExpiredNews(shouldCheck)

  // El flag de login es de un solo uso: ya lo leímos arriba, lo apagamos.
  useEffect(() => {
    if (justLoggedIn) consumeJustLoggedIn()
  }, [justLoggedIn, consumeJustLoggedIn])

  const people = data?.people ?? []
  const vehicles = data?.vehicles ?? []
  const hasNews = people.length > 0 || vehicles.length > 0

  // Abre el modal al llegar los datos, sólo si hay algo que avisar. El día se
  // registra cuando el modal aparece, no cuando se consulta: si no hay
  // novedades no se guarda nada y se vuelve a chequear en el próximo ingreso.
  useEffect(() => {
    if (!shouldCheck || !user || !data || !hasNews) return
    localStorage.setItem(lastShownKey(user.id), today())
    setTab(people.length > 0 ? 'people' : 'vehicles')
    setOpen(true)
  }, [shouldCheck, user, data, hasNews, people.length])

  const rows = tab === 'people' ? people : vehicles

  const tabs: { key: DType; label: string; icon: React.ReactNode; count: number }[] = [
    { key: 'people', label: 'Personas', icon: <Users className="size-4" />, count: people.length },
    { key: 'vehicles', label: 'Vehículos', icon: <Car className="size-4" />, count: vehicles.length },
  ]

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TriangleAlert className="size-5 text-red-600" /> Novedades
          </DialogTitle>
          <DialogDescription>
            Personas y vehículos con más de un documento vencido.
          </DialogDescription>
        </DialogHeader>

        {/* Pestañas */}
        <div className="flex gap-1 border-b">
          {tabs.map(({ key, label, icon, count }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-current={tab === key ? 'page' : undefined}
              className={cn(
                '-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                tab === key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {icon} {label}
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums',
                  tab === key ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground',
                )}
              >
                {count}
              </span>
            </button>
          ))}
        </div>

        <NewsTable rows={rows} unit={tab === 'people' ? 'personas' : 'vehículos'} />

        <DialogFooter>
          <Button onClick={() => setOpen(false)}>Entendido</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
