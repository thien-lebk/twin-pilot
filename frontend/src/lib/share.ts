export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'unavailable'

/**
 * Hands the current view to the platform share sheet, falling back to the
 * clipboard on browsers without Web Share. Never throws: the caller only has to
 * decide what to say.
 */
export async function shareView(title: string, url: string = window.location.href): Promise<ShareResult> {
  try {
    if (navigator.share) {
      await navigator.share({ title, url })
      return 'shared'
    }
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') return 'cancelled'
    return 'unavailable'
  }
}
