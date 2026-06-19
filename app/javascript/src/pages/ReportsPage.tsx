import { Download, Users, Car } from 'lucide-react'
import { Button } from '@/components/ui/button'

// Cada reporte es una descarga directa al endpoint (cookie de sesión same-origin).
const REPORTS = [
  {
    type: 'people',
    title: 'Vencimientos de personas',
    desc: 'Matriz de personas × documentos con la fecha del último vencimiento, coloreada por proximidad.',
    icon: Users,
  },
  {
    type: 'vehicles',
    title: 'Vencimientos de vehículos',
    desc: 'Matriz de vehículos × documentos con la fecha del último vencimiento, coloreada por proximidad.',
    icon: Car,
  },
] as const

export function ReportsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Reportes</h1>
        <p className="text-sm text-muted-foreground">Descargá las matrices de vencimientos en Excel.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {REPORTS.map(({ type, title, desc, icon: Icon }) => (
          <div key={type} className="flex flex-col gap-3 rounded-lg border bg-background p-5">
            <div className="flex items-center gap-2">
              <Icon className="size-5 text-primary" />
              <h2 className="font-medium">{title}</h2>
            </div>
            <p className="flex-1 text-sm text-muted-foreground">{desc}</p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-[#FF0000]" /> Vencido</span>
              <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-[#FF4500]" /> ≤15 días</span>
              <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-[#FFFF00]" /> ≤30 días</span>
              <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-[#32CD32]" /> Vigente</span>
            </div>
            <Button asChild className="self-start">
              <a href={`/api/v1/reports/matriz?type=${type}`}>
                <Download className="size-4" /> Descargar Excel
              </a>
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}
