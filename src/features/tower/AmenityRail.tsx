import { ArrowUpRight } from '../../components/ui/Icons'
import { preloadImage, preloadVideo } from '../../lib/preload'
import { cn } from '../../lib/cn'

type AmenityRailProps = {
  canTour: boolean
  onPool: () => void
  onPromenade: () => void
  onUnit: () => void
}

type CardProps = {
  eyebrow: string
  title: string
  image: string
  badge?: string
  onClick: () => void
  onHover?: () => void
  className?: string
}

function AmenityCard({ eyebrow, title, image, badge, onClick, onHover, className }: CardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      onPointerEnter={onHover}
      onFocus={onHover}
      className={cn(
        'group relative block w-full overflow-hidden rounded-2xl border border-white/12 bg-ink-900 text-left shadow-xl transition-all duration-300 hover:-translate-y-1 hover:border-white/30',
        className,
      )}
    >
      <div className="aspect-[4/3] overflow-hidden">
        <img
          src={image}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4">
        <p className="text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-bone-300">{eyebrow}</p>
        <p className="mt-0.5 text-sm font-medium text-white">{title}</p>
      </div>
      {badge ? (
        <span className="absolute right-3 top-3 rounded-full border border-white/25 bg-ink-950/50 px-2 py-1 text-[0.55rem] font-semibold tracking-[0.12em] text-white backdrop-blur-md">
          {badge}
        </span>
      ) : null}
      <span className="absolute right-4 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/25 bg-ink-950/40 text-white opacity-0 backdrop-blur-md transition-opacity duration-300 group-hover:opacity-100">
        <ArrowUpRight className="h-4 w-4" />
      </span>
    </button>
  )
}
