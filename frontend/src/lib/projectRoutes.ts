export const PROJECT_SLUG = 'makers-district'
export const PROJECT_PATH = `/abu-dhabi/${PROJECT_SLUG}`
export const DEFAULT_LANG = 'en'
export const CITY_SLUG = 'abu-dhabi'
const CITY_COUNTRY_SLUG = 'uae'

export function portfolioHref(lang: string = DEFAULT_LANG): string {
  return withLang('/', lang)
}

/** The city landing page; it opens the globe with the city's country selected. */
export function cityHref(lang: string = DEFAULT_LANG): string {
  const params = new URLSearchParams()
  params.set('lang', lang || DEFAULT_LANG)
  params.set('country', CITY_COUNTRY_SLUG)
  return `/${CITY_SLUG}?${params.toString()}`
}

type ProjectHrefOptions = {
  slug?: string | null
  tower?: string | null
  lang?: string | null
}

export function projectHref({ slug, tower, lang = DEFAULT_LANG }: ProjectHrefOptions = {}): string {
  const params = new URLSearchParams()
  params.set('lang', lang || DEFAULT_LANG)
  if (tower) params.set('tower', tower)
  return `/abu-dhabi/${slug || PROJECT_SLUG}?${params.toString()}`
}

type AmenityHrefOptions = {
  slug?: string | null
  towerId?: string | null
  amenityId: string
  lang?: string | null
}

/**
 * A tower-bound amenity always opens under its tower. A project amenity opens on
 * its own, so the breadcrumb never claims a building that does not own it.
 */
export function amenityHref({ slug, towerId, amenityId, lang = DEFAULT_LANG }: AmenityHrefOptions): string {
  const path = towerId
    ? `/towers/${towerId}/amenities/${amenityId}`
    : `/abu-dhabi/${slug || PROJECT_SLUG}/amenities/${amenityId}`
  return withLang(path, lang || DEFAULT_LANG)
}

export function langFrom(searchParams: URLSearchParams): string {
  return searchParams.get('lang') || DEFAULT_LANG
}

export function withLang(path: string, lang: string): string {
  const [pathname, query = ''] = path.split('?')
  const params = new URLSearchParams(query)
  params.set('lang', lang || DEFAULT_LANG)
  const nextQuery = params.toString()
  return nextQuery ? `${pathname}?${nextQuery}` : pathname
}
