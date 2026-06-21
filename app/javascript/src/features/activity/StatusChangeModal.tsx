import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Combobox } from '@/components/ui/combobox'
import { useActivityReasonOptions } from '@/features/activity_reasons/useActivityReasons'
import type { DType, ActivityKind } from '@/types'

// Fecha local en formato YYYY-MM-DD (sin desfasaje por UTC).
function todayISO() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

export interface StatusChangePayload {
  activity_reason_id: number
  description?: string
  date?: string
}

interface Props {
  open: boolean
  onClose: () => void
  dType: DType
  action: ActivityKind // 'baja' | 'alta'
  recordName: string
  isPending?: boolean
  onConfirm: (payload: StatusChangePayload) => void
}

export function StatusChangeModal({ open, onClose, dType, action, recordName, isPending, onConfirm }: Props) {
  const { data: reasons } = useActivityReasonOptions(dType, action)
  const [reasonId, setReasonId] = useState<number | null>(null)
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(todayISO())
  const [error, setError] = useState<string | null>(null)

  const isBaja = action === 'baja'
  const verb = isBaja ? 'Dar de baja' : 'Reactivar'

  useEffect(() => {
    if (!open) return
    setReasonId(null)
    setDescription('')
    setDate(todayISO())
    setError(null)
  }, [open])

  function submit() {
    if (!reasonId) {
      setError('Elegí un motivo')
      return
    }
    onConfirm({ activity_reason_id: reasonId, description: description.trim() || undefined, date })
  }

  const options = (reasons ?? []).map((r) => ({ value: r.id, label: r.reason }))

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>
            {verb}: {recordName}
          </DialogTitle>
          <DialogDescription>
            {isBaja
              ? 'Registrá el motivo de la baja. Queda en el histórico.'
              : 'Registrá el motivo del alta. Queda en el histórico.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reason">Motivo</Label>
            <Combobox
              id="reason"
              options={options}
              value={reasonId}
              onChange={(v) => {
                setReasonId(Number(v))
                setError(null)
              }}
              placeholder="Elegí un motivo…"
              emptyText="No hay motivos cargados"
              invalid={!!error}
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
            {options.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No hay motivos de {action} cargados para {dType === 'people' ? 'personas' : 'vehículos'}.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">Fecha</Label>
            <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Detalle (opcional)</Label>
            <Input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Aclaración del movimiento…"
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant={isBaja ? 'destructive' : 'default'}
            onClick={submit}
            disabled={isPending}
          >
            {isPending ? 'Guardando…' : verb}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
