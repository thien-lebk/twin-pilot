import { apiBaseUrl } from './dataSource'

export type AdminField = {
  name: string
  type: string
  isList: boolean
  required: boolean
  id: boolean
  unique: boolean
  default: string | null
  editable: boolean
  relation: string | null
}

export type AdminCollection = {
  name: string
  displayField: string
  listFields: string[]
  idField: string
  fields: AdminField[]
}

export type AdminUser = {
  id: string
  email: string
  name: string
  role: { id: string; name: string; permissions?: Record<string, string[]> }
}

export type AdminListResponse = {
  items: Array<Record<string, unknown>>
  total: number
  collection: string
  listFields: string[]
}

const CSRF_KEY = 'twin_admin_csrf'

export class AdminApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'AdminApiError'
    this.status = status
  }
}

function csrfToken(): string {
  return typeof window === 'undefined' ? '' : localStorage.getItem(CSRF_KEY) ?? ''
}

export function setCsrfToken(token: string): void {
  if (typeof window !== 'undefined') localStorage.setItem(CSRF_KEY, token)
}

export function clearCsrfToken(): void {
  if (typeof window !== 'undefined') localStorage.removeItem(CSRF_KEY)
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; csrf?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.csrf !== false && options.method && options.method !== 'GET') {
    const token = csrfToken()
    if (token) headers['X-CSRF-Token'] = token
  }

  const response = await fetch(`${apiBaseUrl}/v1/admin${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  const payload = (await response.json().catch(() => ({}))) as { error?: string }
  if (!response.ok) {
    if (response.status === 401) clearCsrfToken()
    throw new AdminApiError(payload.error ?? `Request failed (${response.status})`, response.status)
  }
  return payload as T
}

export async function login(email: string, password: string) {
  const result = await request<{ user: AdminUser; csrfToken: string }>('/auth/login', {
    method: 'POST',
    body: { email, password },
    csrf: false,
  })
  setCsrfToken(result.csrfToken)
  return result
}

export async function me() {
  const result = await request<{ user: AdminUser; csrfToken: string }>('/auth/me')
  setCsrfToken(result.csrfToken)
  return result
}

export async function logout() {
  try {
    await request('/auth/logout', { method: 'POST' })
  } finally {
    clearCsrfToken()
  }
}

export function schema() {
  return request<{ collections: AdminCollection[]; role: AdminUser['role'] }>('/schema')
}

export type ListParams = {  q?: string
  published?: boolean
  limit?: number
  offset?: number
}

export function listCollection(collection: string, params: ListParams = {}) {
  const search = new URLSearchParams()
  if (params.q?.trim()) search.set('q', params.q.trim())
  if (params.published !== undefined) search.set('published', String(params.published))
  if (params.limit !== undefined) search.set('limit', String(params.limit))
  if (params.offset !== undefined) search.set('offset', String(params.offset))
  const suffix = search.toString()
  return request<AdminListResponse>(`/${encodeURIComponent(collection)}${suffix ? `?${suffix}` : ''}`)
}

export function getRecord(collection: string, id: string) {
  return request<{ item: Record<string, unknown> }>(`/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`)
}

export function createRecord(collection: string, item: Record<string, unknown>) {
  return request<{ item: Record<string, unknown> }>(`/${encodeURIComponent(collection)}`, {
    method: 'POST',
    body: item,
  })
}

export function updateRecord(collection: string, id: string, item: Record<string, unknown>) {
  return request<{ item: Record<string, unknown> }>(
    `/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: item },
  )
}

export function deleteRecord(collection: string, id: string) {
  return request<{ ok: boolean }>(`/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export function publishRecord(collection: string, id: string, published: boolean) {
  return request(`/${encodeURIComponent(collection)}/${encodeURIComponent(id)}/${published ? 'publish' : 'unpublish'}`, {
    method: 'POST',
  })
}

export function options(model: string) {
  return request<{ options: Array<{ value: string; label: string }> }>(`/options/${encodeURIComponent(model)}`)
}

export function listUsers() {
  return request<{ items: Array<AdminUser & { active: boolean; lastLoginAt: string | null }> }>('/users')
}

export function createUser(input: { email: string; name: string; password: string; roleId: string; active?: boolean }) {
  return request<{ user: AdminUser }>('/users', { method: 'POST', body: input })
}

export function updateUser(id: string, input: Record<string, unknown>) {
  return request<{ user: AdminUser }>(`/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: input })
}

export function listRoles() {
  return request<{ items: RoleRecord[] }>('/roles')
}

export type RoleRecord = {
  id: string
  name: string
  description: string | null
  permissions: Record<string, string[]>
}

export type AuditEntry = {
  id: string
  action: string
  entity: string
  entityId: string | null
  createdAt: string
  actor: { id: string; email: string; name: string } | null
}

export function listAudit() {
  return request<{ items: AuditEntry[] }>('/audit')
}

export type MediaAssetRecord = {
  id: string
  key: string
  url: string
  mimeType: string
  alt: string | null
  width: number | null
  height: number | null
}

export function uploadMedia(input: { filename: string; dataUrl: string; alt?: string }) {
  return request<{ asset: MediaAssetRecord }>('/media/upload', { method: 'POST', body: input })
}

export type MediaStorageConfig = {
  storage: 'blob' | 'database'
  maxBytes: number
  allowedTypes: string[]
}

export function mediaConfig() {
  return request<MediaStorageConfig>('/media/config')
}

/** Short-lived bearer token the Blob SDK uses (it cannot send the admin cookie). */
export function uploadSession() {
  return request<{ token: string; expiresAt: number }>('/media/upload-session', { method: 'POST' })
}

export function registerUploadedMedia(input: {
  url: string
  pathname: string
  contentType: string
  alt?: string
}) {
  return request<{ asset: MediaAssetRecord }>('/media/register', { method: 'POST', body: input })
}

export function uploadEndpoint(): string {
  return `${apiBaseUrl}/v1/admin/media/client-upload`
}

// Uploaded files live behind the API, while design media stays on the static host.
export function resolveMediaUrl(url: string): string {
  if (!url) return ''
  if (url.startsWith('/v1/media/')) return `${apiBaseUrl}${url}`
  return url
}

export function createRole(input: { name: string; description?: string | null; permissions?: Record<string, string[]> }) {
  return request<{ role: unknown }>('/roles', { method: 'POST', body: input })
}

export function updateRole(id: string, input: Record<string, unknown>) {
  return request<{ role: unknown }>(`/roles/${encodeURIComponent(id)}`, { method: 'PATCH', body: input })
}
