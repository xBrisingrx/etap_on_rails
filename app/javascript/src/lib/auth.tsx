import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'
import { api } from '@/lib/api'
import type { User } from '@/types'

interface AuthContextValue {
  user: User | null
  loading: boolean
  // true sólo entre el login y que alguien lo consuma. Sirve para disparar
  // cosas que van una vez por inicio de sesión (el modal de novedades), sin
  // que se disparen al recargar o al abrir otra pestaña con la sesión abierta.
  justLoggedIn: boolean
  consumeJustLoggedIn: () => void
  login: (login: string, password: string) => Promise<User>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [justLoggedIn, setJustLoggedIn] = useState(false)

  useEffect(() => {
    api
      .get<{ user: User | null }>('/me')
      .then((r) => setUser(r.data.user))
      .finally(() => setLoading(false))
  }, [])

  const consumeJustLoggedIn = useCallback(() => setJustLoggedIn(false), [])

  async function login(login: string, password: string) {
    const r = await api.post<{ user: User }>('/session', { login, password })
    setUser(r.data.user)
    setJustLoggedIn(true)
    return r.data.user
  }

  async function logout() {
    await api.delete('/session')
    setUser(null)
    setJustLoggedIn(false)
  }

  return (
    <AuthContext.Provider value={{ user, loading, justLoggedIn, consumeJustLoggedIn, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
