import { useEffect, useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Search, ArrowLeft, User, Car, RefreshCw, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useComplianceLookup } from '@/features/compliance/useCompliance'
import type { ComplianceCandidate } from '@/types'

function mmss(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

// QR a pantalla completa con la cuenta regresiva del token.
function QrPanel({
  candidate,
  ttl,
  onBack,
  onRegenerate,
  regenerating,
}: {
  candidate: ComplianceCandidate
  ttl: number
  onBack: () => void
  onRegenerate: () => void
  regenerating: boolean
}) {
  const [left, setLeft] = useState(ttl)

  // Reinicia el contador cada vez que llega un token nuevo.
  useEffect(() => {
    setLeft(ttl)
    const id = setInterval(() => setLeft((n) => (n > 0 ? n - 1 : 0)), 1000)
    return () => clearInterval(id)
  }, [candidate.token, ttl])

  const url = `${window.location.origin}/verificar/${candidate.token}`
  const expired = left === 0

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2">
        <ArrowLeft className="size-4" /> Volver
      </Button>

      <div className="space-y-1 text-center">
        <div className="flex items-center justify-center gap-2 text-lg font-semibold">
          {candidate.type === 'Person' ? <User className="size-5 text-primary" /> : <Car className="size-5 text-primary" />}
          {candidate.label}
        </div>
        {candidate.detail && <p className="text-sm text-muted-foreground">{candidate.detail}</p>}
      </div>

      {/* Fondo blanco y margen claro: es lo que más ayuda a que la cámara enfoque. */}
      <div className="flex justify-center">
        <div className="relative rounded-xl border bg-white p-4">
          <QRCodeSVG value={url} size={260} level="M" marginSize={2} />
          {expired && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-white/95 text-center">
              <p className="font-semibold">Código vencido</p>
              <Button size="sm" onClick={onRegenerate} disabled={regenerating}>
                <RefreshCw className="size-4" /> Generar de nuevo
              </Button>
            </div>
          )}
        </div>
      </div>

      {!expired && (
        <p className="text-center text-sm text-muted-foreground">
          Vence en <span className="font-semibold tabular-nums text-foreground">{mmss(left)}</span>
        </p>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Mostrale este código al personal de portería para que lo escanee.
      </p>
    </div>
  )
}

export function GatePage() {
  const lookup = useComplianceLookup()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<ComplianceCandidate | null>(null)

  const candidates = lookup.data?.data ?? []
  const ttl = lookup.data?.expires_in ?? 300
  const searched = lookup.isSuccess

  async function search(e: React.FormEvent) {
    e.preventDefault()
    if (!query.trim()) return
    setSelected(null)
    const result = await lookup.mutateAsync(query.trim())
    // Si hay un único candidato vamos directo al QR.
    if (result.data.length === 1) setSelected(result.data[0])
  }

  // Vuelve a pedir el token (el anterior caducó).
  async function regenerate() {
    if (!selected) return
    const result = await lookup.mutateAsync(query.trim())
    const same = result.data.find((c) => c.type === selected.type && c.id === selected.id)
    setSelected(same ?? null)
  }

  const title = useMemo(() => (selected ? 'Tu código' : 'Mi código de acceso'), [selected])

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-md items-center px-4">
          <span className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="size-5 text-primary" /> {title}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-4 p-4">
        {selected ? (
          <QrPanel
            candidate={selected}
            ttl={ttl}
            onBack={() => {
              setSelected(null)
              setQuery('')
              lookup.reset()
            }}
            onRegenerate={regenerate}
            regenerating={lookup.isPending}
          />
        ) : (
          <>
            <form onSubmit={search} className="space-y-3">
              <label htmlFor="q" className="block text-sm font-medium">
                Ingresá tu DNI o el dominio del vehículo
              </label>
              <div className="flex gap-2">
                <Input
                  id="q"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="30123456 o AB123CD"
                  // Teclado de texto a propósito: el campo acepta DNI y dominio,
                  // así que inputMode="numeric" bloquearía las letras en el celular.
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  className="h-12 text-lg"
                />
                <Button type="submit" size="lg" disabled={lookup.isPending || !query.trim()}>
                  <Search className="size-4" />
                </Button>
              </div>
            </form>

            {lookup.isPending && <p className="text-center text-sm text-muted-foreground">Buscando…</p>}

            {lookup.isError && (
              <p className="rounded bg-destructive/10 px-3 py-2 text-sm text-destructive">
                No se pudo buscar. Reintentá.
              </p>
            )}

            {searched && candidates.length === 0 && (
              <div className="rounded-lg border bg-background p-6 text-center">
                <p className="font-medium">Sin resultados</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  No hay personas ni vehículos activos con ese DNI o dominio.
                </p>
              </div>
            )}

            {/* Más de un candidato: hay DNI y dominios repetidos en la base. */}
            {candidates.length > 1 && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Hay {candidates.length} registros con ese dato. Elegí el tuyo por número de legajo:
                </p>
                {candidates.map((c) => (
                  <button
                    key={`${c.type}-${c.id}`}
                    type="button"
                    onClick={() => setSelected(c)}
                    className="flex w-full items-center gap-3 rounded-lg border bg-background p-3 text-left transition-colors hover:bg-muted/50"
                  >
                    {c.type === 'Person' ? (
                      <User className="size-4 shrink-0 text-primary" />
                    ) : (
                      <Car className="size-4 shrink-0 text-primary" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{c.label}</span>
                      {c.detail && <span className="block text-xs text-muted-foreground">{c.detail}</span>}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
