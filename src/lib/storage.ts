const HINT_KEY = 'twin360.tourHintSeen'

export function hasSeenTourHint(): boolean {
  try {
    return window.localStorage.getItem(HINT_KEY) === '1'
  } catch {
    return false
  }
}

export function markTourHintSeen(): void {
  try {
    window.localStorage.setItem(HINT_KEY, '1')
  } catch {
    // Storage can be unavailable in private browsing; the hint is non-critical.
  }
}
