import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listCollection } from '../lib/adminApi'
import { useAdminAuth } from './auth'
import { humanize } from './ui'

export function DashboardPage() {
  const { collections, user } = useAdminAuth()
  const [counts, setCounts] = useState<Record<string, number>>({})
  const isAdmin = user?.role.name === 'Administrator'

  useEffect(() => {
    let cancelled = false
    Promise.all(
      collections.map(async (collection) => {
        try {
          const result = await listCollection(collection.name, { limit: 1 })
          return [collection.name, result.total] as const
        } catch {
          return [collection.name, -1] as const
        }
      }),
    ).then((entries) => {
      if (!cancelled) setCounts(Object.fromEntries(entries))
    })
    return () => {
      cancelled = true
    }
  }, [collections])

  return (
    <div>
      <p className="eyebrow text-brand-400">Content studio</p>
      <h1 className="mt-2 text-3xl font-medium tracking-[-0.04em] text-white">Welcome, {user?.name}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-bone-300">
        Manage the project, inventory, tours, media and sales enquiries from one place. Everything here writes straight to the
        same API the public experience reads.
      </p>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {collections.map((collection) => {
          const count = counts[collection.name]
          return (
            <Link
              key={collection.name}
              to={`/admin/${collection.name}`}
              className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 transition-colors hover:border-brand-400/40 hover:bg-white/[0.06]"
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium text-white">{humanize(collection.name)}</p>
                <span className="text-xs tabular-nums text-bone-400">
                  {count === undefined ? '…' : count < 0 ? '—' : count}
                </span>
              </div>
              <p className="mt-1 text-xs leading-5 text-bone-400">Edit {humanize(collection.name)} records and publishing state.</p>
              <span className="mt-4 inline-flex text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-brand-400">Open →</span>
            </Link>
          )
        })}
      </div>
      {isAdmin ? (
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-sm font-medium text-white">Administration</p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Link to="/admin/audit" className="rounded-full border border-white/12 px-3 py-1.5 text-bone-200 hover:border-white/30 hover:text-white">
              Activity log
            </Link>
            <Link to="/admin/users" className="rounded-full border border-white/12 px-3 py-1.5 text-bone-200 hover:border-white/30 hover:text-white">
              Users
            </Link>
            <Link to="/admin/roles" className="rounded-full border border-white/12 px-3 py-1.5 text-bone-200 hover:border-white/30 hover:text-white">
              Roles &amp; permissions
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  )
}
