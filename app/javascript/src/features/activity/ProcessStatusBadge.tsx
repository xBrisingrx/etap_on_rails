import { CircleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { PROCESS_STATUS_LABELS, type ProcessStatus } from '@/types'

interface Props {
  status: ProcessStatus
  active: boolean
  inProcess: boolean
  // Si se pasa, el estado "en proceso" se vuelve clickeable para ver qué falta.
  onShowPending?: () => void
}

// Los cuatro estados de personas y vehículos. "En proceso" se distingue en
// ámbar: el alta/baja es válida, sólo le faltan documentos.
export function ProcessStatusBadge({ status, active, inProcess, onShowPending }: Props) {
  const label = PROCESS_STATUS_LABELS[status] ?? (active ? 'Activo' : 'Inactivo')

  if (!inProcess) {
    return <Badge variant={active ? 'default' : 'secondary'}>{label}</Badge>
  }

  const className =
    'inline-flex items-center gap-1 rounded-full border border-amber-400 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800'

  if (!onShowPending) {
    return (
      <span className={className}>
        <CircleAlert className="size-3.5" />
        {label}
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={onShowPending}
      title="Ver qué documentos faltan"
      className={`${className} transition-colors hover:bg-amber-100`}
    >
      <CircleAlert className="size-3.5" />
      {label}
    </button>
  )
}
