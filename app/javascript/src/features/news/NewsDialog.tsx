import { useEffect, useState } from 'react'
import { Users, Car, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/lib/auth'
import { useExpiredNews } from './useExpiredNews'
import type { DType, ExpiredNewsRow } from '@/types'
import { cn } from '@/lib/utils'

// Se muestra una vez por sesión del navegador, por usuario.
const seenKey = (userId: number) => `etap:news-seen:${userId}`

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
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<DType>('people')

  // Si ya se mostró en esta sesión, no volvemos a pedir los datos.
  const [alreadySeen] = useState(() => (user ? sessionStorage.getItem(seenKey(user.id)) === '1' : true))

  const { data } = useExpiredNews(!!user && !alreadySeen)

  const people = data?.people ?? []
  const vehicles = data?.vehicles ?? []
  const hasNews = people.length > 0 || vehicles.length > 0

  // Abre el modal al llegar los datos, sólo si hay algo que avisar.
  useEffect(() => {
    if (!user || alreadySeen || !data || !hasNews) return
    sessionStorage.setItem(seenKey(user.id), '1')
    setTab(people.length > 0 ? 'people' : 'vehicles')
    setOpen(true)
  }, [user, alreadySeen, data, hasNews, people.length])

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
