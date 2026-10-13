import { useParams } from 'react-router-dom'
import { CircleCheck, CircleX, User, Car, FileWarning, Clock } from 'lucide-react'
import { useVerification } from '@/features/compliance/useCompliance'
import type { ComplianceResult } from '@/types'

// dd/mm/aaaa a partir de YYYY-MM-DD, sin pasar por Date (evita corrimientos de zona).
function formatDate(iso: string) {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function formatDateTime(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-muted/30 p-4">
      <div className="mx-auto max-w-md space-y-4">{children}</div>
    </div>
  )
}

function Result({ data }: { data: ComplianceResult }) {
  const Icon = data.type === 'Person' ? User : Car
  // Sin documentos asignados no es un apto: no hay nada que lo respalde.
  const sinDocumentos = data.total === 0

  return (
    <>
      {/* Bloque de estado: legible de un vistazo y a distancia. */}
      <div
        className={`rounded-xl p-6 text-center text-white ${data.apto ? 'bg-green-600' : 'bg-red-600'}`}
        role="status"
      >
        {data.apto ? (
          <CircleCheck className="mx-auto size-16" strokeWidth={2.5} />
        ) : (
          <CircleX className="mx-auto size-16" strokeWidth={2.5} />
        )}
        <p className="mt-3 text-3xl font-bold tracking-tight">{data.apto ? 'APTO' : 'NO APTO'}</p>
        <p className="mt-1 text-sm opacity-90">
          {data.apto
            ? `${data.valid} de ${data.total} documentos vigentes`
            : sinDocumentos
              ? 'Sin documentación asignada'
              : `${data.valid} de ${data.total} documentos vigentes`}
        </p>
      </div>

      {/* Identificación */}
      <div className="rounded-lg border bg-background p-4">
        <div className="flex items-center gap-2">
          <Icon className="size-5 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{data.label}</p>
            {data.detail && <p className="text-sm text-muted-foreground">{data.detail}</p>}
          </div>
        </div>
      </div>

      {sinDocumentos && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Este registro no tiene documentación asignada, así que no se puede validar su aptitud. Avisá a la
          administración.
        </div>
      )}

      {data.expired.length > 0 && (
        <div className="overflow-hidden rounded-lg border bg-background">
          <div className="flex items-center gap-2 border-b bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">
            <FileWarning className="size-4" /> Documentos vencidos ({data.expired.length})
          </div>
          <ul className="divide-y">
            {data.expired.map((doc) => (
              <li key={doc.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 break-words">{doc.name}</span>
                <span className="shrink-0 rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                  venció {formatDate(doc.expiration_date)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.missing.length > 0 && (
        <div className="overflow-hidden rounded-lg border bg-background">
          <div className="flex items-center gap-2 border-b bg-orange-50 px-4 py-2.5 text-sm font-semibold text-orange-800">
            <FileWarning className="size-4" /> Sin presentar ({data.missing.length})
          </div>
          <ul className="divide-y">
            {data.missing.map((doc) => (
              <li key={doc.name} className="px-4 py-2.5 text-sm break-words">
                {doc.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <Clock className="size-3.5" /> Consultado el {formatDateTime(data.checked_at)}
      </p>
    </>
  )
}

export function VerificationPage() {
  const { token } = useParams<{ token: string }>()
  const { data, isLoading, isError } = useVerification(token)

  if (isLoading) {
    return (
      <Shell>
        <div className="h-44 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-lg bg-muted" />
      </Shell>
    )
  }

  if (isError || !data) {
    return (
      <Shell>
        <div className="rounded-xl bg-muted p-6 text-center">
          <CircleX className="mx-auto size-14 text-muted-foreground" />
          <p className="mt-3 text-xl font-bold">Código no válido</p>
          <p className="mt-2 text-sm text-muted-foreground">
            El código venció o no es correcto. Pedí que lo generen de nuevo.
          </p>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <Result data={data} />
    </Shell>
  )
}
