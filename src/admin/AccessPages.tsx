import { useEffect, useState } from 'react'
import { Button } from '../components/ui/Button'
import {
  createRole,
  createUser,
  listAudit,
  listRoles,
  listUsers,
  updateRole,
  updateUser,
  type AdminUser,
  type AuditEntry,
  type RoleRecord,
} from '../lib/adminApi'
import { useAdminAuth } from './auth'
import { Notice, Panel, humanize, inputClass } from './ui'

type AdminUserRow = AdminUser & { active: boolean; lastLoginAt: string | null }

const ACTIONS = ['read', 'write', 'delete'] as const
type Action = (typeof ACTIONS)[number]

function PermissionMatrix({ permissions, onChange, disabled }: {
  permissions: Record<string, string[]>
  onChange: (value: Record<string, string[]>) => void
  disabled?: boolean
}) {
  const { collections } = useAdminAuth()
  const rows = ['*', ...collections.map((collection) => collection.name)]

  const toggle = (row: string, action: Action) => {
    const current = permissions[row] ?? []
    const next = current.includes(action) ? current.filter((item) => item !== action) : [...current, action]
    const updated = { ...permissions }
    if (next.length === 0) delete updated[row]
    else updated[row] = next
    onChange(updated)
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[460px] text-left text-xs">
        <thead className="text-[0.55rem] uppercase tracking-[0.14em] text-bone-400">
          <tr>
            <th className="px-2 py-2 font-semibold">Collection</th>
            {ACTIONS.map((action) => (
              <th key={action} className="px-2 py-2 text-center font-semibold">{action}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/8">
          {rows.map((row) => (
            <tr key={row}>
              <td className="px-2 py-1.5 text-bone-200">{row === '*' ? 'Everything (*)' : humanize(row)}</td>
              {ACTIONS.map((action) => {
                const checked = (permissions[row] ?? []).includes(action) || (permissions[row] ?? []).includes('*')
                return (
                  <td key={action} className="px-2 py-1.5 text-center">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggle(row, action)}
                      className="h-3.5 w-3.5 accent-brand-500"
                    />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function UsersPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([])
  const [roles, setRoles] = useState<Array<{ id: string; name: string }>>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState({ name: '', roleId: '', active: true, password: '' })
  const [form, setForm] = useState({ email: '', name: '', password: '', roleId: '' })

  const refresh = () => {
    Promise.all([listUsers(), listRoles()])
      .then(([userResult, roleResult]) => {
        setUsers(userResult.items)
        setRoles(roleResult.items)
        setForm((current) => ({ ...current, roleId: current.roleId || roleResult.items[0]?.id || '' }))
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load users'))
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const startEdit = (user: AdminUserRow) => {
    setEditing(user.id)
    setDraft({ name: user.name, roleId: user.role.id, active: user.active, password: '' })
  }

  const saveEdit = async (id: string) => {
    setError('')
    try {
      await updateUser(id, {
        name: draft.name,
        roleId: draft.roleId,
        active: draft.active,
        ...(draft.password ? { password: draft.password } : {}),
      })
      setEditing(null)
      setNotice('User updated.')
      refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update user')
    }
  }

  return (
    <div>
      <p className="eyebrow text-brand-400">Administration</p>
      <h1 className="mt-2 text-3xl font-medium tracking-[-0.04em] text-white">Users</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-bone-300">
        Editors sign in at <span className="text-white">/admin/login</span>. A role decides which collections and actions
        they can use.
      </p>
      {error ? <div className="mt-5"><Notice>{error}</Notice></div> : null}
      {notice ? <div className="mt-5"><Notice tone="success">{notice}</Notice></div> : null}

      <Panel className="mt-6" title="Add a user" description="Share the temporary password directly with the editor; they can change it after signing in.">
        <form
          onSubmit={async (event) => {
            event.preventDefault()
            setError('')
            try {
              await createUser(form)
              setForm({ email: '', name: '', password: '', roleId: roles[0]?.id ?? '' })
              setNotice('User created.')
              refresh()
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : 'Could not create user')
            }
          }}
          className="grid gap-3 sm:grid-cols-2"
        >
          <input placeholder="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} required />
          <input placeholder="Email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className={inputClass} required />
          <input placeholder="Temporary password (8+ characters)" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className={inputClass} required minLength={8} />
          <select value={form.roleId} onChange={(event) => setForm({ ...form, roleId: event.target.value })} className={inputClass} required>
            {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
          </select>
          <div className="sm:col-span-2"><Button type="submit">Create user</Button></div>
        </form>
      </Panel>

      <div className="mt-6 overflow-hidden rounded-2xl border border-white/10">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-white/[0.04] text-[0.58rem] uppercase tracking-[0.14em] text-bone-400">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {users.map((user) => {
              const isEditing = editing === user.id
              return (
                <tr key={user.id} className="align-middle">
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className={`h-9 ${inputClass}`} />
                    ) : (
                      <span className="text-bone-100">{user.name}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-bone-300">{user.email}</td>
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <select value={draft.roleId} onChange={(event) => setDraft({ ...draft, roleId: event.target.value })} className={`h-9 ${inputClass}`}>
                        {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                      </select>
                    ) : (
                      <span className="text-bone-300">{user.role.name}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <label className="flex items-center gap-2 text-xs text-bone-300">
                        <input type="checkbox" checked={draft.active} onChange={(event) => setDraft({ ...draft, active: event.target.checked })} className="h-3.5 w-3.5 accent-brand-500" />
                        Active
                      </label>
                    ) : (
                      <span className={user.active ? 'text-emerald-300' : 'text-bone-500'}>{user.active ? 'Active' : 'Inactive'}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isEditing ? (
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <input placeholder="New password" type="password" value={draft.password} onChange={(event) => setDraft({ ...draft, password: event.target.value })} className={`h-9 w-40 ${inputClass}`} minLength={8} />
                        <button type="button" onClick={() => saveEdit(user.id)} className="text-xs font-semibold text-brand-400 hover:text-brand-300">Save</button>
                        <button type="button" onClick={() => setEditing(null)} className="text-xs text-bone-400 hover:text-white">Cancel</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => startEdit(user)} className="text-xs font-semibold text-brand-400 hover:text-brand-300">Edit</button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function RolesPage() {
  const [roles, setRoles] = useState<RoleRecord[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [creating, setCreating] = useState({ name: '', description: '', permissions: {} as Record<string, string[]> })
  const [drafts, setDrafts] = useState<Record<string, Record<string, string[]>>>({})

  const refresh = () => {
    listRoles()
      .then((result) => {
        setRoles(result.items)
        setDrafts(Object.fromEntries(result.items.map((role) => [role.id, role.permissions ?? {}])))
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load roles'))
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div>
      <p className="eyebrow text-brand-400">Administration</p>
      <h1 className="mt-2 text-3xl font-medium tracking-[-0.04em] text-white">Roles &amp; permissions</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-bone-300">
        Administrator always has full access. Every other role is limited by the ticks below — read, write and delete per
        collection.
      </p>
      {error ? <div className="mt-5"><Notice>{error}</Notice></div> : null}
      {notice ? <div className="mt-5"><Notice tone="success">{notice}</Notice></div> : null}

      <Panel className="mt-6" title="Create a role">
        <form
          onSubmit={async (event) => {
            event.preventDefault()
            setError('')
            try {
              await createRole({ name: creating.name, description: creating.description, permissions: creating.permissions })
              setCreating({ name: '', description: '', permissions: {} })
              setNotice('Role created.')
              refresh()
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : 'Could not create role')
            }
          }}
          className="grid gap-3 sm:grid-cols-2"
        >
          <input placeholder="Role name" value={creating.name} onChange={(event) => setCreating({ ...creating, name: event.target.value })} className={inputClass} required />
          <input placeholder="Description" value={creating.description} onChange={(event) => setCreating({ ...creating, description: event.target.value })} className={inputClass} />
          <div className="sm:col-span-2 rounded-xl border border-white/10 p-3">
            <PermissionMatrix permissions={creating.permissions} onChange={(permissions) => setCreating({ ...creating, permissions })} />
          </div>
          <div className="sm:col-span-2"><Button type="submit">Create role</Button></div>
        </form>
      </Panel>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {roles.map((role) => {
          const isAdmin = role.name === 'Administrator'
          const draft = drafts[role.id] ?? {}
          return (
            <Panel
              key={role.id}
              title={role.name}
              description={role.description || 'No description'}
              actions={
                isAdmin ? (
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-emerald-200">
                    Full access
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      setError('')
                      try {
                        await updateRole(role.id, { permissions: draft })
                        setNotice(`${role.name} permissions saved.`)
                      } catch (cause) {
                        setError(cause instanceof Error ? cause.message : 'Could not save role')
                      }
                    }}
                    className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-bone-200 hover:border-white/30 hover:text-white"
                  >
                    Save permissions
                  </button>
                )
              }
            >
              {isAdmin ? (
                <p className="text-xs text-bone-400">Administrators bypass all permission checks.</p>
              ) : (
                <PermissionMatrix
                  permissions={draft}
                  onChange={(permissions) => setDrafts((current) => ({ ...current, [role.id]: permissions }))}
                />
              )}
            </Panel>
          )
        })}
      </div>
    </div>
  )
}

export function AuditPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    listAudit()
      .then((result) => setEntries(result.items))
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load the activity log'))
  }, [])

  return (
    <div>
      <p className="eyebrow text-brand-400">Administration</p>
      <h1 className="mt-2 text-3xl font-medium tracking-[-0.04em] text-white">Activity log</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-bone-300">Every create, update, publish and delete made in the CMS.</p>
      {error ? <div className="mt-5"><Notice>{error}</Notice></div> : null}
      <div className="mt-6 overflow-hidden rounded-2xl border border-white/10">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-white/[0.04] text-[0.58rem] uppercase tracking-[0.14em] text-bone-400">
            <tr>
              <th className="px-4 py-3 font-semibold">When</th>
              <th className="px-4 py-3 font-semibold">Actor</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">Record</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {entries.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-10 text-center text-bone-400">No activity yet.</td></tr>
            ) : entries.map((entry) => (
              <tr key={entry.id}>
                <td className="whitespace-nowrap px-4 py-3 text-bone-400">{new Date(entry.createdAt).toLocaleString()}</td>
                <td className="px-4 py-3 text-bone-200">{entry.actor?.name ?? entry.actor?.email ?? 'System'}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full border border-white/12 px-2 py-0.5 text-[0.6rem] uppercase tracking-[0.12em] text-bone-200">
                    {entry.action}
                  </span>
                </td>
                <td className="px-4 py-3 text-bone-300">{entry.entity}{entry.entityId ? ` · ${entry.entityId}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
