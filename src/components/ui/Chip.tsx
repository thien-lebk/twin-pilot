import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

type ChipProps = {
  active?: boolean
  children: ReactNode
  className?: string
  onClick?: () => void
  disabled?: boolean
}

export function Chip({ active = false, children, className, onClick, disabled }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 items-center rounded-full border px-4 text-[0.7rem] font-semibold tracking-[0.04em] transition-all duration-200',
        active
          ? 'border-brand-400 bg-brand-500 text-white shadow-[0_8px_24px_rgba(179,18,27,0.28)]'
          : 'border-white/20 bg-ink-950/35 text-bone-200 backdrop-blur-md hover:border-white/40 hover:text-white',
        disabled && 'cursor-not-allowed opacity-40',
        className,
      )}
    >
      {children}
    </button>
  )
}
