import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { useProjectBundleOptional } from '../../lib/projectData'
import { isFavourite, toggleFavourite } from '../../lib/storage'
import { ArrowRight, Heart, Share, UserPlus } from '../ui/Icons'
import { Logo } from './Logo'
import { RegisterInterestDialog } from './RegisterInterestDialog'

export type Crumb = {
  label: string
  to?: string
  onClick?: () => void
}

type TopNavProps = {
  crumbs?: Crumb[]
  className?: string
}

const pillClass =
  'glass-panel flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full pl-5 text-sm text-ink-950/50 transition-colors hover:text-ink-950'

const actionClass =
  'flex cursor-pointer items-center gap-1.5 text-sm text-ink-950/80 transition-colors hover:text-ink-950'

export function TopNav({ crumbs = [], className }: TopNavProps) {
  const bundle = useProjectBundleOptional()
  const project = bundle?.project ?? null
  const favouriteId = project?.id ?? 'makers-district'
  const [favourite, setFavourite] = useState(() => isFavourite(favouriteId))
  const [notice, setNotice] = useState<string | null>(null)
  const [registerOpen, setRegisterOpen] = useState(false)

  useEffect(() => {
    setFavourite(isFavourite(favouriteId))
  }, [favouriteId])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 2600)
    return () => window.clearTimeout(timer)
  }, [notice])

  const handleShare = async () => {
    const url = window.location.href
    const title = project?.name ?? document.title
    try {
      if (navigator.share) {
        await navigator.share({ title, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setNotice('Link copied to clipboard')
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return
      setNotice('Copy the address bar link to share this view')
    }
  }

  const handleFavourite = () => {
    const saved = toggleFavourite(favouriteId)
    setFavourite(saved)
    setNotice(saved ? `${project?.name ?? 'Project'} saved to favourites` : 'Removed from favourites')
  }

  return (
    <>
      <header className={cn('pointer-events-none absolute inset-x-0 top-0 z-40 p-4 md:p-8 md:pt-4', className)}>
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          <div className="pointer-events-auto hidden shrink-0 items-center md:flex">
            <Logo />
          </div>

          <nav
            aria-label="Breadcrumb"
            className="pointer-events-auto flex h-10 min-w-0 flex-1 items-center justify-start overflow-hidden md:justify-center"
          >
            {crumbs.map((crumb, index) => {
              const current = index === crumbs.length - 1
              const tightStack = crumbs.length > 2
              // Each pill tucks 34px under the next one, so the pills that are
              // overlapped keep that space in their right padding and their
              // label never disappears beneath the neighbour.
              const position = cn(
                index > 0 && (index === 1 && tightStack ? 'lg:-ml-[34px]' : 'sm:-ml-[34px]'),
                current ? 'pr-5' : 'pr-5',
                !current && 'hidden sm:flex',
                index === 0 && tightStack && 'sm:hidden lg:flex',
              )
              const label = <span className="translate-y-px">{crumb.label}</span>

              if (current) {
                return (
                  <span
                    key={`${crumb.label}-${index}`}
                    aria-current="page"
                    style={{ zIndex: index + 1 }}
                    className={cn(
                      'primary-gradient-button relative !h-10 shrink-0 cursor-default rounded-full! whitespace-nowrap px-5! font-semibold',
                      position,
                    )}
                  >
                    {label}
                  </span>
                )
              }

              return crumb.onClick ? (
                <button
                  key={`${crumb.label}-${index}`}
                  type="button"
                  onClick={crumb.onClick}
                  style={{ zIndex: index + 1 }}
                  className={cn(pillClass, position)}
                >
                  {label}
                </button>
              ) : crumb.to ? (
                <Link
                  key={`${crumb.label}-${index}`}
                  to={crumb.to}
                  style={{ zIndex: index + 1 }}
                  className={cn(pillClass, position)}
                >
                  {label}
                </Link>
              ) : (
                <span key={`${crumb.label}-${index}`} style={{ zIndex: index + 1 }} className={cn(pillClass, position)}>
                  {label}
                </span>
              )
            })}
          </nav>

          <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-4">
            <div className="glass-panel flex h-10 items-center gap-1 rounded-shared px-2 text-ink-950 sm:gap-4 sm:px-4">
              <div className="flex items-center overflow-hidden rounded-2xl border border-ink-950/20 bg-white/5">
                <span className="flex h-6 items-center rounded-xl bg-white px-3 py-0.5 text-xs font-medium tracking-wide text-ink-950">
                  <span className="translate-y-px">En</span>
                </span>
                <span className="flex h-6 items-center px-3 py-0.5 text-xs font-medium tracking-wide text-ink-950/50">
                  <span className="translate-y-px">Ar</span>
                </span>
              </div>

              <div className="flex items-center gap-2 sm:gap-5">
                <button type="button" onClick={handleShare} aria-label="Share" className={actionClass}>
                  <Share className="size-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={handleFavourite}
                  aria-label="Favourites"
                  aria-pressed={favourite}
                  className={actionClass}
                >
                  <Heart className={cn('size-4 shrink-0', favourite && 'fill-current')} />
                  <span className="hidden translate-y-px text-[14px] lg:inline">Favourites</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setRegisterOpen(true)}
              aria-label="Register Interest"
              className="primary-gradient-button !h-10 !w-10 !p-0 lg:!w-auto lg:!px-6"
            >
              <span className="hidden translate-y-px lg:inline font-semibold">Register Interest</span>
              <ArrowRight className="hidden size-4 shrink-0 lg:block" />
              <UserPlus className="size-4 shrink-0 lg:hidden" />
            </button>
          </div>
        </div>

        {notice ? (
          <div role="status" className="pointer-events-none absolute right-4 top-full md:right-6">
            <span className="glass-panel block rounded-shared px-4 py-2 text-xs font-medium text-ink-950 shadow-lg">
              {notice}
            </span>
          </div>
        ) : null}
      </header>

      <RegisterInterestDialog
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        projectId={project?.id}
        projectName={project?.name}
      />
    </>
  )
}
