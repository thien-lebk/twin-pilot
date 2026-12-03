import fs from 'node:fs'

const env = Object.fromEntries(
  fs
    .readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line.includes('=') && !line.startsWith('#'))
    .map((line) => {
      const index = line.indexOf('=')
      return [line.slice(0, index), line.slice(index + 1)]
    }),
)

const baseUrl = env.PUBLIC_URL ?? 'http://127.0.0.1:8055'

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(`${options.method ?? 'GET'} ${path}: ${payload.errors?.[0]?.message ?? response.statusText}`)
  }
  return payload.data
}

async function login() {
  const data = await request('/auth/login', {
    method: 'POST',
    body: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
  })
  return data.access_token
}

async function ensurePolicy(token, definition) {
  const policies = await request('/policies?limit=-1', { token })
  const existing = policies.find((policy) => policy.name === definition.name)
  if (existing) return existing.id
  const created = await request('/policies', { method: 'POST', token, body: definition })
  return created.id
}

async function ensureRole(token, definition) {
  const roles = await request('/roles?limit=-1', { token })
  const existing = roles.find((role) => role.name === definition.name)
  if (existing) return existing.id
  const created = await request('/roles', { method: 'POST', token, body: definition })
  return created.id
}

async function ensureAccess(token, role, policy) {
  const access = await request('/access?limit=-1', { token })
  if (access.some((entry) => entry.role === role && entry.policy === policy)) return
  await request('/access', {
    method: 'POST',
    token,
    body: { role, policy, sort: 1 },
  })
}

async function ensurePermission(token, policy, collection, action, fields = ['*']) {
  const permissions = await request(
    `/permissions?limit=-1&filter[policy][_eq]=${policy}&filter[collection][_eq]=${collection}&filter[action][_eq]=${action}`,
    { token },
  )
  const body = {
    policy,
    collection,
    action,
    fields,
    permissions: {},
    validation: null,
    presets: null,
  }
  if (permissions.length > 0) {
    await request(`/permissions/${permissions[0].id}`, { method: 'PATCH', token, body })
    return
  }
  await request('/permissions', { method: 'POST', token, body })
}

const roleDefinitions = [
  {
    name: 'Content Editor',
    icon: 'edit',
    description: 'Edits project, tower, masterplan, amenity, unit and tour content.',
    policy: { name: 'Content Editor', icon: 'edit', description: 'Content editing access', admin_access: false, app_access: true, enforce_tfa: false },
    grants: [
      ...['Project', 'Tower', 'UnitType', 'FloorPlan', 'Masterplan', 'Amenity', 'Scene', 'TransitionClip', 'ViewFilter', 'SiteSettings'].flatMap((collection) => [
        [collection, 'read'],
        [collection, 'create'],
        [collection, 'update'],
      ]),
      ['MediaAsset', 'read'],
      ['MediaAsset', 'create'],
      ['Enquiry', 'read'],
      ['Unit', 'read'],
      ['Unit', 'update'],
      ['UnitStatusHistory', 'read'],
      ['UnitStatusHistory', 'create'],
    ],
  },
  {
    name: 'Sales & Inventory',
    icon: 'sell',
    description: 'Updates unit status and price, and works sales enquiries.',
    policy: { name: 'Sales & Inventory', icon: 'sell', description: 'Inventory and enquiry access', admin_access: false, app_access: true, enforce_tfa: false },
    grants: [
      ['Project', 'read'],
      ['Tower', 'read'],
      ['Unit', 'read'],
      ['Unit', 'update'],
      ['UnitStatusHistory', 'read'],
      ['UnitStatusHistory', 'create'],
      ['Enquiry', 'read'],
      ['Enquiry', 'update'],
      ['MediaAsset', 'read'],
    ],
  },
  {
    name: 'Viewer',
    icon: 'visibility',
    description: 'Read-only access to public project content.',
    policy: { name: 'Viewer', icon: 'visibility', description: 'Read-only content access', admin_access: false, app_access: true, enforce_tfa: false },
    grants: [
      ...['Project', 'Tower', 'UnitType', 'FloorPlan', 'Masterplan', 'Amenity', 'Scene', 'TransitionClip', 'ViewFilter', 'SiteSettings', 'Unit', 'MediaAsset'].map((collection) => [collection, 'read']),
    ],
  },
]

const token = await login()

for (const definition of roleDefinitions) {
  const policy = await ensurePolicy(token, definition.policy)
  const role = await ensureRole(token, { name: definition.name, icon: definition.icon, description: definition.description })
  await ensureAccess(token, role, policy)
  for (const [collection, action] of definition.grants) {
    await ensurePermission(token, policy, collection, action)
  }
  console.log(`Role ready: ${definition.name}`)
}
