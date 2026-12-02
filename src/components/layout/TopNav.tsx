import { Link } from 'react-router-dom'
import { MapIcon } from '../ui/Icons'
import { cn } from '../../lib/cn'
import { projectHref } from '../../lib/projectRoutes'
import { Logo } from './Logo'

export type Crumb = {
  label: string
  to?: string
  onClick?: () => void
}

type TopNavProps = {
  crumbs?: Crumb[]
  showMasterPlanLink?: boolean
  masterPlanHref?: string
  onMasterPlanClick?: () => void
  className?: string
}

const masterPlanClass =
  'hidden h-9 items-center gap-2 rounded-full border border-white/20 bg-ink-950/30 px-4 text-[0.68rem] font-semibold tracking-[0.08em] text-bone-100 backdrop-blur-md transition-colors hover:border-white/40 hover:text-white sm:inline-flex'

export function TopNav({
  crumbs = [],
  showMasterPlanLink = true,
  masterPlanHref = projectHref(),
  onMasterPlanClick,
  className,
}: TopNavProps) {
  return (
    <header className={cn('pointer-events-none absolute inset-x-0 top-0 z-40', className)}>
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink-950/85 via-ink-950/35 to-transparent" />
      <div className="relative mx-auto flex h-20 max-w-[1800px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
        <div className="pointer-events-auto">
          <Logo />
        </div>

        {crumbs.length > 0 ? (
          <nav
            aria-label="Breadcrumb"
            className="pointer-events-auto hidden min-w-0 items-center gap-2 text-[0.7rem] font-medium tracking-[0.03em] text-bone-300 md:flex"
          >
            {crumbs.map((crumb, index) => (
              <span key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-2">
                {index > 0 ? <span className="text-white/25">/</span> : null}
                {crumb.onClick ? (
                  <button
                    type="button"
                    onClick={crumb.onClick}
                    className="truncate transition-colors hover:text-white"
                  >
                    {crumb.label}
                  </button>
                ) : crumb.to ? (
                  <Link to={crumb.to} className="truncate transition-colors hover:text-white">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="truncate text-bone-50">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        ) : null}

        <div className="pointer-events-auto flex items-center gap-2">
          {showMasterPlanLink ? (
            onMasterPlanClick ? (
              <button type="button" onClick={onMasterPlanClick} className={masterPlanClass}>
                <MapIcon className="h-3.5 w-3.5" />
                Master plan
              </button>
            ) : (
              <Link to={masterPlanHref} className={masterPlanClass}>
                <MapIcon className="h-3.5 w-3.5" />
                Master plan
              </Link>
            )
          ) : null}
          <span className="grid h-9 min-w-9 place-items-center rounded-full border border-white/15 bg-ink-950/30 px-3 text-[0.65rem] font-semibold tracking-[0.16em] text-bone-300 backdrop-blur-md">
            EN
          </span>
        </div>
      </div>
    </header>
  )
}
