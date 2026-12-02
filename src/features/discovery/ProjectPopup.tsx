import { Link } from 'react-router-dom'
import { ArrowRight, Building, Close } from '../../components/ui/Icons'
import type { GlobeProject } from './discoveryData'

type ProjectPopupProps = {
  project: GlobeProject
  onClose: () => void
}

export function ProjectPopup({ project, onClose }: ProjectPopupProps) {
  return (
    <section
      role="dialog"
      aria-label={`${project.name} project`}
      data-testid="project-popup"
      className="pointer-events-auto absolute inset-x-3 bottom-10 z-30 overflow-hidden rounded-[1.6rem] border border-white/15 bg-ink-950/86 p-4 shadow-[0_30px_90px_rgba(0,0,0,0.55)] backdrop-blur-2xl sm:bottom-8 sm:left-8 sm:right-auto sm:w-[380px] sm:p-6"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/70 to-transparent" />
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl border border-brand-400/30 bg-brand-500/10 text-brand-400">
            <Building className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[0.55rem] font-semibold uppercase tracking-[0.2em] text-brand-400">
              {project.city} · {project.country}
            </p>
            <h1 className="mt-1 text-2xl font-medium tracking-[-0.04em] text-white">{project.name}</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close project details"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 text-bone-300 transition-colors hover:border-white/35 hover:text-white"
        >
          <Close className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-4 text-sm leading-6 text-bone-300">{project.address}</p>

      <Link
        to={project.route}
        className="mt-5 inline-flex h-12 w-full items-center justify-between rounded-full bg-brand-500 px-5 text-sm font-medium text-white shadow-[0_12px_40px_rgba(179,18,27,0.35)] transition-all duration-200 hover:bg-brand-400 active:scale-[0.99]"
      >
        Explore Project
        <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  )
}
