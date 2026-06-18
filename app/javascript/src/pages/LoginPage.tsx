import { useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { FileText } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth'

export function LoginPage() {
  const { user, login, loading } = useAuth()
  const navigate = useNavigate()
  const [loginId, setLoginId] = useState('admin')
  const [password, setPassword] = useState('password123')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (loading) return null
  if (user) return <Navigate to="/personas" replace />

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const u = await login(loginId, password)
      toast.success(`Bienvenido, ${u.name}`, { description: 'Ingresaste al sistema correctamente.' })
      navigate('/personas')
    } catch {
      setError('Credenciales inválidas')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-4 rounded-lg border bg-background p-6 shadow-sm">
        <div className="flex flex-col items-center gap-2">
          <div className="rounded-full bg-primary/10 p-3">
            <FileText className="size-6 text-primary" />
          </div>
          <h1 className="text-xl font-semibold">Etap on Rails</h1>
          <p className="text-sm text-muted-foreground">Iniciá sesión para continuar</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="login">Email o usuario</Label>
          <Input
            id="login"
            type="text"
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
            placeholder="admin   o   admin@example.com"
            required
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Contraseña</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </div>

        {error && <div className="rounded bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? 'Ingresando…' : 'Ingresar'}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          Demo: <code>admin</code> o <code>admin@example.com</code> / <code>password123</code>
        </p>
      </form>
    </div>
  )
}
