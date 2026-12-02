type ConnectionLike = { saveData?: boolean; effectiveType?: string }

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function isSaveData(): boolean {
  if (typeof navigator === 'undefined') return false
  const connection = (navigator as Navigator & { connection?: ConnectionLike }).connection
  return Boolean(connection?.saveData) || connection?.effectiveType === '2g'
}

export function shouldSkipTransitionVideo(): boolean {
  return prefersReducedMotion() || isSaveData()
}
