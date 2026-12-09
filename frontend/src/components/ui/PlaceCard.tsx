import { useEffect, useState, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { shareView } from '../../lib/share'
import { Close, Share } from './Icons'

type PlaceCardProps = HTMLAttributes<HTMLDivElement> & {
  image: string
  imageAlt: string
  badge: string
  title: string
  address: string
  onClose?: () => void
  closeLabel?: string
  /** Cards that carry the page's primary place use `h1`; popups stay `h2`. */
  headingLevel?: 'h1' | 'h2'
  children?: ReactNode
  footer?: ReactNode
}

/**
 * The project / building card used by the discovery popup and the master-plan
 * panel: image header, category badge, name, address and actions on one light
 * glass surface.
 */
export function PlaceCard({
  image,
  imageAlt,
  badge,
  title,
  address,
  onClose,
  closeLabel = 'Close',
  headingLevel: Heading = 'h2',
  children,
  footer,
  className,
  ...rest
}: PlaceCardProps) {
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 2600)
    return () => window.clearTimeout(timer)
  }, [notice])

  const handleShare = async () => {
    const result = await shareView(title)
    if (result === 'copied') setNotice('Link copied')
    if (result === 'unavailable') setNotice('Copy the address bar link to share')
  }

  return (
    <div className={cn('glass-panel overflow-hidden rounded-shared text-ink-950', className)} {...rest}>
      <div className="relative h-32 w-full overflow-hidden bg-ink-800 md:h-40">
        <img src={image} alt={imageAlt} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-t from-black/30 via-transparent to-transparent" />
        <span className="absolute left-3 top-3 rounded-full border border-white/60 bg-white/55 px-2.5 py-1 text-[9px] uppercase tracking-[0.18em] text-brand-500 shadow-sm backdrop-blur-md md:px-3 md:text-[10px]">
          <span className="inline-block translate-y-px">{badge}</span>
        </span>
      </div>

      <div className="px-3 pb-1.5 pt-2.5 md:px-4 md:pb-2 md:pt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Heading className="truncate text-sm font-bold text-ink-950 md:text-base">{title}</Heading>
            <p className="mt-1 text-xs font-medium leading-snug text-ink-950/80 md:text-sm">{address}</p>
            {notice ? (
              <p role="status" className="mt-1 text-[11px] font-medium text-ink-950/55">
                {notice}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2 pt-0.5">
            <button
              type="button"
              aria-label="Share"
              onClick={handleShare}
              className="cursor-pointer text-ink-950/80 transition hover:text-ink-950"
            >
              <Share className="size-4" />
            </button>
            {onClose ? (
              <button
                type="button"
                aria-label={closeLabel}
                onClick={onClose}
                className="cursor-pointer text-ink-950/70 transition hover:text-ink-950"
              >
                <Close className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {children}

      {footer ? <div className="space-y-2 px-3 pb-3 pt-2 md:px-4 md:pb-4">{footer}</div> : null}
    </div>
  )
}
