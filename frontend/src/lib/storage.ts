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

const FAVOURITES_KEY = 'twin360.favourites'

export function readFavourites(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVOURITES_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function isFavourite(id: string): boolean {
  return readFavourites().includes(id)
}

/** Returns the new saved state for `id`. */
export function toggleFavourite(id: string): boolean {
  const favourites = readFavourites()
  const index = favourites.indexOf(id)
  if (index >= 0) favourites.splice(index, 1)
  else favourites.push(id)
  try {
    window.localStorage.setItem(FAVOURITES_KEY, JSON.stringify(favourites))
  } catch {
    // Storage can be unavailable in private browsing; the toggle stays in memory.
  }
  return index < 0
}
