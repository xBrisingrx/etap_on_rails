import { Pencil, FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { Profile } from '@/types'
import { useProfileDocuments } from './useProfileDocuments'

interface Props {
  profile: Profile | null
  open: boolean
  onClose: () => void
  canEdit: boolean
  onEdit: (id: number) => void
}

// Una fila etiqueta/valor. Los textos largos ocupan ancho completo.
function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm">{children || '—'}</div>
    </div>
  )
}

export function ProfileDetailSheet({ profile, open, onClose, canEdit, onEdit }: Props) {
  const p = profile
  const { data: documents = [], isLoading } = useProfileDocuments(open ? (p?.id ?? null) : null)

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent>
        {p && (
          <>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                {p.name}
                <Badge variant={p.active ? 'default' : 'secondary'}>{p.active ? 'Activo' : 'Inactivo'}</Badge>
              </SheetTitle>
              <SheetDescription>Perfil de {p.d_type === 'people' ? 'personas' : 'vehículos'}</SheetDescription>
            </SheetHeader>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Vigencia">
                {p.start_date || p.end_date ? `${p.start_date ?? '—'} → ${p.end_date ?? '—'}` : null}
              </Field>
              <Field label="Descripción" full>
                {p.description && <p className="whitespace-pre-wrap">{p.description}</p>}
              </Field>
            </div>

            <div className="space-y-2 border-t pt-4">
              <h3 className="text-sm font-medium text-muted-foreground">Documentos del perfil ({documents.length})</h3>
              {isLoading ? (
                <p className="text-sm text-muted-foreground">Cargando…</p>
              ) : documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin documentos asignados.</p>
              ) : (
                <ul className="space-y-1">
                  {documents.map((dp) => (
                    <li key={dp.id} className="flex items-center gap-2 rounded border bg-muted/30 px-3 py-2 text-sm">
                      <FileText className="size-4 text-muted-foreground" />
                      <span className="font-medium">{dp.document.name}</span>
                      {dp.start_date && (
                        <Badge variant="secondary" className="ml-auto font-normal">desde {dp.start_date}</Badge>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <SheetFooter>
              {canEdit && (
                <Button
                  onClick={() => {
                    onClose()
                    onEdit(p.id)
                  }}
                >
                  <Pencil className="size-4" /> Editar
                </Button>
              )}
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
