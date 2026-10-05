import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { api } from '@/lib/api'
import type { User } from '@/types'

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (login: string, password: string) => Promise<User>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .get<{ user: User | null }>('/me')
      .then((r) => setUser(r.data.user))
      .finally(() => setLoading(false))
  }, [])

  async function login(login: string, password: string) {
    const r = await api.post<{ user: User }>('/session', { login, password })
    // Cada inicio de sesión vuelve a mostrar el modal de novedades.
    sessionStorage.removeItem(`etap:news-seen:${r.data.user.id}`)
    setUser(r.data.user)
    return r.data.user
  }

  async function logout() {
    await api.delete('/session')
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
