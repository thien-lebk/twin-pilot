import { lazy, Suspense, useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { TransitionProvider } from '../components/transitions/TransitionProvider'
import { LoadingScreen } from '../components/ui/Feedback'
import { MasterPlanPage } from '../features/masterplan/MasterPlanPage'
import { TowerPage } from '../features/tower/TowerPage'
import { ProjectDataLayout } from '../lib/projectData'

const GlobeLandingPage = lazy(() =>
  import('../features/discovery/GlobeLandingPage').then((module) => ({ default: module.GlobeLandingPage })),
)
const AmenityPage = lazy(() =>
  import('../features/amenities/AmenityPage').then((module) => ({ default: module.AmenityPage })),
)
const UnitTourPage = lazy(() =>
  import('../features/unit/UnitTourPage').then((module) => ({ default: module.UnitTourPage })),
)
const AdminApp = lazy(() => import('../admin/AdminApp'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

function NotFound() {
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-ink-950 px-6">
      <div className="max-w-md text-center">
        <p className="eyebrow mb-3">404</p>
        <h1 className="text-4xl font-medium tracking-[-0.04em] text-white">This view is not on the plan.</h1>
        <p className="mt-3 text-sm leading-6 text-bone-300">Return to project discovery to continue the journey.</p>
        <Link
          to="/"
          className="mt-6 inline-flex h-11 items-center rounded-full bg-brand-500 px-6 text-sm font-medium text-white transition-colors hover:bg-brand-400"
        >
          Back to project discovery
        </Link>
      </div>
    </main>
  )
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <TransitionProvider>
        <Suspense fallback={<LoadingScreen label="Loading 360°" />}>
          <Routes>
            <Route path="/" element={<GlobeLandingPage />} />
            <Route path="/abu-dhabi" element={<GlobeLandingPage />} />
            <Route path="/admin/*" element={<AdminApp />} />
            <Route element={<ProjectDataLayout />}>
              <Route path="/abu-dhabi/:projectSlug" element={<MasterPlanPage />} />
              <Route path="/abu-dhabi/:projectSlug/amenities/:amenityId" element={<AmenityPage />} />
              <Route path="/towers/:towerId" element={<TowerPage />} />
              <Route path="/towers/:towerId/amenities/:amenityId" element={<AmenityPage />} />
              <Route path="/units/:unitId" element={<UnitTourPage />} />
              <Route path="/units/:unitId/tour/:sceneId" element={<UnitTourPage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </TransitionProvider>
    </>
  )
}
