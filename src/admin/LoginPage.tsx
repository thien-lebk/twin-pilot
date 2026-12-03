import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { useAdminAuth } from './auth'
import { Notice, inputClass, labelClass } from './ui'

export function LoginPage() {
  const { user, signIn } = useAdminAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/admin" replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await signIn(email, password)
      navigate('/admin', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-[100dvh] place-items-center bg-ink-950 px-6">
      <form onSubmit={submit} className="w-full max-w-sm rounded-[1.75rem] border border-white/12 bg-white/[0.04] p-7 shadow-2xl backdrop-blur-xl">
        <p className="eyebrow text-brand-400">Twin 360 CMS</p>
        <h1 className="mt-2 text-3xl font-medium tracking-[-0.04em] text-white">Content studio</h1>
        <p className="mt-2 text-sm leading-6 text-bone-300">Sign in to manage project content and inventory.</p>
        <label className="mt-6 block">
          <span className={labelClass}>Email</span>
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={`mt-2 ${inputClass}`}
            required
          />
        </label>
        <label className="mt-4 block">
          <span className={labelClass}>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={`mt-2 ${inputClass}`}
            required
          />
        </label>
        {error ? <div className="mt-4"><Notice>{error}</Notice></div> : null}
        <Button type="submit" className="mt-6 w-full justify-center" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
        <Link to="/" className="mt-5 block text-center text-xs text-bone-400 hover:text-white">
          Back to public site
        </Link>
      </form>
    </main>
  )
}
