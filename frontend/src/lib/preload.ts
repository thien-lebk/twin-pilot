const imageCache = new Map<string, HTMLImageElement>()
const videoCache = new Map<string, HTMLVideoElement>()

export function preloadImage(src: string): void {
  if (typeof window === 'undefined' || imageCache.has(src)) return
  const image = new Image()
  image.decoding = 'async'
  image.src = src
  imageCache.set(src, image)
}

export function preloadVideo(src: string): void {
  if (typeof window === 'undefined' || videoCache.has(src)) return
  const video = document.createElement('video')
  video.preload = 'auto'
  video.muted = true
  video.playsInline = true
  video.src = src
  video.load()
  videoCache.set(src, video)
}
