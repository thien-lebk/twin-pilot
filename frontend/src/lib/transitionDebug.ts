/**
 * One debug channel for anything that competes with the transition overlay:
 * the clip itself and the panorama that loads behind it. Always on in
 * development; in a build enable it with
 * `localStorage.setItem('transition-debug', '1')` and reload.
 */
export function transitionDebugEnabled(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.localStorage.getItem('transition-debug') === '1') return true
    if (window.localStorage.getItem('transition-debug') === '0') return false
  } catch {
    // Private mode: fall through to the dev default.
  }
  return import.meta.env.DEV
}

export function debugTransition(event: string, details: Record<string, unknown> = {}): void {
  if (!transitionDebugEnabled()) return
  console.info(`[transition] ${event}`, details)
}
