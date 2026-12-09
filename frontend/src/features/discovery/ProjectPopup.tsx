import { Link } from 'react-router-dom'
import { PlaceCard } from '../../components/ui/PlaceCard'
import type { GlobeProject } from './discoveryData'

type ProjectPopupProps = {
  project: GlobeProject
  onClose: () => void
}

const FALLBACK_IMAGE = '/media/masterplan/master-plan-view-1920.webp'

export function ProjectPopup({ project, onClose }: ProjectPopupProps) {
  return (
    <PlaceCard
      role="dialog"
      aria-label={`${project.name} project`}
      data-testid="project-popup"
      className="pointer-events-auto absolute inset-x-3 bottom-10 z-30 shadow-[0_30px_90px_rgba(0,0,0,0.45)] sm:bottom-8 sm:left-8 sm:right-auto sm:w-[380px]"
      image={project.image || FALLBACK_IMAGE}
      imageAlt={project.name}
      badge="Residential"
      title={project.name}
      address={project.address}
      onClose={onClose}
      closeLabel="Close project details"
      footer={
        <Link to={project.route} className="primary-gradient-button w-full justify-center">
          <span className="translate-y-px">Explore Project</span>
        </Link>
      }
    />
  )
}
