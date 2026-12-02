import { useEffect, type ReactNode } from 'react'
import { Close } from './Icons'
import { IconButton } from './Button'
import { cn } from '../../lib/cn'

type ModalProps = {
  open: boolean
  onClose: () => void
  title: string
  eyebrow?: string
  children: ReactNode
  className?: string
  wide?: boolean
}

export function Modal({ open, onClose, title, eyebrow, children, className, wide }: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-ink-950/75 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className={cn(
          'fade-enter relative max-h-[92vh] w-full overflow-hidden rounded-t-[2rem] border border-white/12 bg-ink-900/95 shadow-2xl sm:rounded-[2rem]',
          wide ? 'sm:max-w-5xl' : 'sm:max-w-xl',
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
          <div>
            {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
            <h2 className="text-lg font-medium tracking-tight text-bone-50">{title}</h2>
          </div>
          <IconButton label="Close" onClick={onClose} size="sm" variant="ghost" autoFocus>
            <Close className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="panel-scroll max-h-[calc(92vh-5.5rem)] overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}
