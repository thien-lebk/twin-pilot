import { useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { LoadingScreen } from '../components/ui/Feedback'
import { useAdminAuth } from './auth'
import { humanize } from './ui'

export function AdminLayout() {
  const { user, collections, loading, signOut } = useAdminAuth()
  const navigate = useNavigate()
  const [navOpen, setNavOpen] = useState(false)

  if (loading) return <LoadingScreen label="Loading CMS" />
  if (!user) return <Navigate to="/admin/login" replace />

  const isAdmin = user.role.name === 'Administrator'
  const groups: Array<{ title: string; items: Array<{ to: string; label: string }> }> = [
    { title: 'Overview', items: [{ to: '/admin', label: 'Dashboard' }] },
    {
      title: 'Content',
      items: [
        { to: '/admin/plan', label: 'Plan map' },
        ...collections.map((collection) => ({
          to: `/admin/${collection.slug}`,
          label: humanize(collection.name),
        })),
      ],
    },
    ...(isAdmin
      ? [
          {
            title: 'Administration',
            items: [
              { to: '/admin/audit', label: 'Activity log' },
              { to: '/admin/users', label: 'Users' },
              { to: '/admin/roles', label: 'Roles' },
            ],
          },
        ]
      : []),
  ]

  return (
    <div className="min-h-[100dvh] bg-ink-950 text-bone-100">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink-950/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg border border-white/12 px-2 py-1 text-white lg:hidden"
              onClick={() => setNavOpen((value) => !value)}
              aria-label="Toggle navigation"
            >
              ☰
            </button>
            <Link to="/admin" className="text-sm font-semibold tracking-[-0.02em] text-white">
              IMKAN <span className="text-brand-400">CMS</span>
            </Link>
          </div>
          <div className="flex items-center gap-3 text-xs text-bone-300">
            <span className="hidden sm:inline">{user.name} · {user.role.name}</span>
            <Link to="/" className="rounded-full border border-white/12 px-3 py-1.5 hover:border-white/30 hover:text-white">
              Public site
            </Link>
            <button
              type="button"
              onClick={() => {
                void signOut().then(() => navigate('/admin/login', { replace: true }))
              }}
              className="rounded-full border border-white/12 px-3 py-1.5 hover:border-white/30 hover:text-white"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1600px]">
        <aside className={`${navOpen ? 'block' : 'hidden'} w-full shrink-0 border-r border-white/10 bg-ink-950 p-3 lg:block lg:w-64`}>
          <nav className="sticky top-20 max-h-[calc(100dvh-6rem)] space-y-5 overflow-y-auto pb-6">
            {groups.map((group) => (
              <div key={group.title}>
                <p className="px-3 pb-1 text-[0.55rem] font-semibold uppercase tracking-[0.2em] text-bone-500">{group.title}</p>
                <div className="space-y-0.5">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/admin'}
                      onClick={() => setNavOpen(false)}
                      className={({ isActive }) =>
                        `block rounded-xl px-3 py-2 text-sm transition-colors ${
                          isActive ? 'bg-white/8 text-white' : 'text-bone-300 hover:bg-white/5 hover:text-white'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
