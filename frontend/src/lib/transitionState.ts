const ACTIVE_ATTRIBUTE = 'data-transition-active'

/** Raised by the transition provider while an overlay covers the screen. */
export function isTransitionRunning(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.hasAttribute(ACTIVE_ATTRIBUTE)
}

/**
 * Runs `run` once no transition covers the screen. Heavy destination work — a
 * WebGL viewer build is ~150 ms on the main thread — would otherwise land in
 * the middle of the move and stall its frames.
 */
export function whenTransitionIdle(run: () => void, maxWaitMs = 4000): () => void {
  if (!isTransitionRunning()) {
    run()
    return () => undefined
  }

  let done = false
  const finish = () => {
    if (done) return
    done = true
    observer.disconnect()
    window.clearTimeout(timer)
    run()
  }
  const observer = new MutationObserver(() => {
    if (!isTransitionRunning()) finish()
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [ACTIVE_ATTRIBUTE] })
  const timer = window.setTimeout(finish, maxWaitMs)

  return () => {
    done = true
    observer.disconnect()
    window.clearTimeout(timer)
  }
}
