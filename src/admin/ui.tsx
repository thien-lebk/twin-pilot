import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export function humanize(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function displayValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return `${value.length} items`
  if (typeof value === 'object') return JSON.stringify(value).slice(0, 80)
  return String(value).slice(0, 120)
}

export const inputClass =
  'h-11 w-full rounded-xl border border-white/12 bg-ink-950/60 px-3 text-sm text-white outline-none focus:border-brand-400 disabled:opacity-60'

export const textareaClass =
  'w-full rounded-xl border border-white/12 bg-ink-950/60 px-3 py-2 text-sm leading-6 text-white outline-none focus:border-brand-400'

export const labelClass = 'text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-bone-400'

export function Panel({ title, description, actions, children, className }: {
  title?: string
  description?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('rounded-2xl border border-white/10 bg-white/[0.03] p-5', className)}>
      {title || actions ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title ? <h2 className="text-sm font-medium text-white">{title}</h2> : null}
            {description ? <p className="mt-1 text-xs leading-5 text-bone-400">{description}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  )
}

export function Notice({ tone = 'error', children }: { tone?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const tones = {
    error: 'border-red-400/20 bg-red-500/10 text-red-200',
    success: 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200',
    info: 'border-white/12 bg-white/[0.05] text-bone-200',
  }
  return <p className={cn('rounded-xl border px-4 py-3 text-sm', tones[tone])}>{children}</p>
}
