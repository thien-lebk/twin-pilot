import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { AdminApiError, login, logout, me, schema as fetchSchema, type AdminCollection, type AdminUser } from '../lib/adminApi'

export type AdminAuthValue = {
  user: AdminUser | null
  collections: AdminCollection[]
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AdminAuthContext = createContext<AdminAuthValue | null>(null)

export function useAdminAuth() {
  const value = useContext(AdminAuthContext)
  if (!value) throw new Error('Admin auth context is missing')
  return value
}

export function useCollection(name: string | undefined) {
  const { collections } = useAdminAuth()
  if (!name) return undefined
  const needle = name.toLowerCase()
  return collections.find((item) => item.slug === needle || item.name.toLowerCase() === needle)
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [collections, setCollections] = useState<AdminCollection[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    me()
      .then(async (session) => {
        if (cancelled) return
        setUser(session.user)
        const result = await fetchSchema()
        if (!cancelled) setCollections(result.collections)
      })
      .catch((error: unknown) => {
        if (!(error instanceof AdminApiError) || error.status !== 401) {
          console.error(error)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const signIn = async (email: string, password: string) => {
    const session = await login(email, password)
    const result = await fetchSchema()
    setUser(session.user)
    setCollections(result.collections)
  }

  const signOut = async () => {
    await logout()
    setUser(null)
    setCollections([])
  }

  return (
    <AdminAuthContext.Provider value={{ user, collections, loading, signIn, signOut }}>
      {children}
    </AdminAuthContext.Provider>
  )
}
