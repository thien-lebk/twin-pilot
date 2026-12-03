export const PROJECT_SLUG = 'makers-district'
export const PROJECT_PATH = `/abu-dhabi/${PROJECT_SLUG}`
export const DEFAULT_LANG = 'en'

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
