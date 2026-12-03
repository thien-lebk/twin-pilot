import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ErrorState } from '../components/ui/Feedback'
import { listCollection } from '../lib/adminApi'
import { useCollection } from './auth'
import { Notice, displayValue, humanize } from './ui'

const PAGE_SIZE = 50

export function CollectionPage() {
  const { collection: collectionName = '' } = useParams()
  const collection = useCollection(collectionName)
  const [searchParams, setSearchParams] = useSearchParams()
  const [items, setItems] = useState<Array<Record<string, unknown>>>([])
  const [total, setTotal] = useState(0)
  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const [published, setPublished] = useState<'all' | 'published' | 'draft'>(
    (searchParams.get('state') as 'all' | 'published' | 'draft') ?? 'all',
  )
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const hasPublished = collection?.fields.some((field) => field.name === 'published') ?? false

  const load = useCallback(async () => {
    if (!collection) return
    setLoading(true)
    setError('')
    try {
      const result = await listCollection(collection.name, {
        q: query,
        published: published === 'all' ? undefined : published === 'published',
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      })
      setItems(result.items)
      setTotal(result.total)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load records')
    } finally {
      setLoading(false)
    }
  }, [collection, query, published, page])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const next = new URLSearchParams()
    if (query.trim()) next.set('q', query.trim())
    if (published !== 'all') next.set('state', published)
    setSearchParams(next, { replace: true })
  }, [query, published, setSearchParams])

  if (!collection) return <ErrorState title="Collection not found" message="This content collection is not registered." />

  const idField = collection.idField
  const listFields = collection.listFields.filter((field) => field !== idField)
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand-400">Content</p>
          <h1 className="mt-2 text-3xl font-medium tracking-[-0.04em] text-white">{humanize(collection.name)}</h1>
          <p className="mt-1 text-sm text-bone-400">
            {total} {total === 1 ? 'record' : 'records'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(event) => {
              setPage(0)
              setQuery(event.target.value)
            }}
            placeholder="Search…"
            className="h-10 w-52 rounded-full border border-white/12 bg-ink-900 px-4 text-sm text-white outline-none focus:border-brand-400"
          />
          {hasPublished ? (
            <select
              value={published}
              onChange={(event) => {
                setPage(0)
                setPublished(event.target.value as 'all' | 'published' | 'draft')
              }}
              className="h-10 rounded-full border border-white/12 bg-ink-900 px-3 text-sm text-white outline-none focus:border-brand-400"
            >
              <option value="all">All states</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          ) : null}
          {collection.readOnly ? null : (
            <Link
              to={`/admin/${collection.slug}/new`}
              className="inline-flex h-10 items-center rounded-full bg-brand-500 px-5 text-sm font-medium text-white hover:bg-brand-400"
            >
              New
            </Link>
          )}
        </div>
      </div>

      {error ? <div className="mt-6"><Notice>{error}</Notice></div> : null}

      <div className="mt-6 overflow-hidden rounded-2xl border border-white/10">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-white/[0.04] text-[0.58rem] uppercase tracking-[0.14em] text-bone-400">
              <tr>
                {listFields.map((field) => (
                  <th key={field} className="px-4 py-3 font-semibold">{humanize(field)}</th>
                ))}
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {loading ? (
                <tr><td colSpan={listFields.length + 1} className="px-4 py-10 text-center text-bone-400">Loading…</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={listFields.length + 1} className="px-4 py-10 text-center text-bone-400">No records.</td></tr>
              ) : items.map((item) => {
                const id = String(item[idField])
                return (
                  <tr key={id} className="hover:bg-white/[0.025]">
                    {listFields.map((field, index) => (
                      <td
                        key={field}
                        className={`max-w-[260px] truncate px-4 py-3 ${index === 0 ? 'font-medium text-white' : 'text-bone-300'}`}
                      >
                        {displayValue(item[field])}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/admin/${collection.slug}/${encodeURIComponent(id)}`}
                        className="text-xs font-semibold text-brand-400 hover:text-brand-300"
                      >
                        {collection.readOnly ? 'View' : 'Edit'}
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {pageCount > 1 ? (
        <div className="mt-4 flex items-center justify-between text-xs text-bone-400">
          <span>Page {page + 1} of {pageCount}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((value) => Math.max(0, value - 1))}
              disabled={page === 0 || loading}
              className="rounded-full border border-white/12 px-3 py-1.5 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
              disabled={page >= pageCount - 1 || loading}
              className="rounded-full border border-white/12 px-3 py-1.5 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
