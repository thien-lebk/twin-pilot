import { useEffect, useRef, useState } from 'react'
import { upload as uploadToBlob } from '@vercel/blob/client'
import {
  listCollection,
  mediaConfig,
  registerUploadedMedia,
  resolveMediaUrl,
  uploadEndpoint,
  uploadMedia,
  uploadSession,
  type MediaAssetRecord,
  type MediaStorageConfig,
} from '../lib/adminApi'
import { Button } from '../components/ui/Button'
import type { FrameSequenceManifest } from '../data/types'
import { splitClipIntoFrames } from './frameSplit'
import { Notice, inputClass, labelClass } from './ui'

type Props = {
  value: unknown
  onChange: (value: unknown) => void
  disabled?: boolean
  /** File types the picker offers. Defaults to images plus MP4/WebM. */
  accept?: string
  /** One line under the buttons, for fields with a specific path convention. */
  note?: string
  /**
   * Given for clip fields: the uploaded video is split into a frame sequence.
   * Called with `null` when the clip changes, so a stale sequence is dropped.
   */
  onFrames?: (manifest: FrameSequenceManifest | null) => void
  /** True when the clip already has a frame sequence stored on the record. */
  hasFrames?: boolean
}

// Blob pathnames end up in URLs and `src` attributes, so drop spaces and any
// punctuation a browser would have to escape.
function safeMediaName(name: string): string {
  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name
  const extension = dot > 0 ? name.slice(dot).toLowerCase() : ''
  const slug = base
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 60)
  return `${slug || 'asset'}${extension}`
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read the file'))
    reader.readAsDataURL(file)
  })
}

export function MediaPicker({ value, onChange, disabled, accept, note, onFrames, hasFrames }: Props) {
  const url = typeof value === 'string' ? value : ''
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [library, setLibrary] = useState<MediaAssetRecord[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [maxBytes, setMaxBytes] = useState<number | null>(null)
  const [split, setSplit] = useState<string | null>(null)
  const [splitDone, setSplitDone] = useState('')

  useEffect(() => {
    mediaConfig()
      .then((config) => setMaxBytes(config.maxBytes))
      .catch(() => setMaxBytes(null))
  }, [])

  const openLibrary = async () => {    setError('')
    try {
      const result = await listCollection('MediaAsset', { limit: 200 })
      // Frames belong to the clip that owns them: they are not assets anyone
      // picks, and older splits left one row each.
      const items = (result.items as unknown as MediaAssetRecord[]).filter(
        (asset) => !/-frames-\d{3}/.test(asset.key),
      )
      setLibrary(items)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the media library')
    }
  }

  /** Frames are the clip: extract and store them, and never the video file. */
  const splitAndStore = async (file: File) => {
    if (!onFrames) return false
    // The previous file's frames do not describe this one.
    onFrames(null)
    try {
      const manifest = await splitClipIntoFrames(file, {
        slug: safeMediaName(file.name).replace(/\.[^.]+$/, ''),
        onProgress: (step) =>
          setSplit(
            step.phase === 'extract'
              ? `Splitting frame ${step.done}/${step.total}`
              : `Uploading frame ${step.done}/${step.total}`,
          ),
      })
      onFrames(manifest)
      onChange('')
      setSplitDone(
        `Frame sequence ready: ${manifest.count} frames at ${manifest.fps} fps (${manifest.width}×${manifest.height}). Played at the site's speed — check it below before saving.`,
      )
      return true
    } catch (cause) {
      setError(
        `The clip could not be split (${cause instanceof Error ? cause.message : 'unknown error'}), so nothing was uploaded.`,
      )
      return true
    }
  }

  const upload = async (file: File) => {
    setError('')
    setSplitDone('')
    setBusy(true)
    let stored = ''
    try {
      const config: MediaStorageConfig = await mediaConfig()

      if (file.size > config.maxBytes) {
        setError(`Files must be ${Math.round(config.maxBytes / (1024 * 1024))} MB or smaller.`)
        return
      }
      if (config.allowedTypes.length > 0 && file.type && !config.allowedTypes.includes(file.type)) {
        setError(`${file.type} is not an allowed media type.`)
        return
      }

      if (onFrames && file.type.startsWith('video/')) {
        await splitAndStore(file)
        return
      }

      if (config.storage === 'blob') {
        // The file goes straight to Vercel Blob, so serverless body limits and
        // the API instance never see the bytes.
        const session = await uploadSession()
        const blob = await uploadToBlob(safeMediaName(file.name), file, {
          access: config.access ?? 'public',
          handleUploadUrl: uploadEndpoint(),
          headers: { authorization: `Bearer ${session.token}` },
          multipart: file.size > 8 * 1024 * 1024,
          onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
        })
        const registered = await registerUploadedMedia({
          url: blob.url,
          pathname: blob.pathname,
          contentType: blob.contentType ?? file.type,
        })
        // A private store rejects anonymous reads, so the API returns the URL
        // content should store (a /v1/media/blob path) instead of blob.url.
        stored = registered.asset.url
      } else {
        const dataUrl = await readAsDataUrl(file)
        const result = await uploadMedia({ filename: safeMediaName(file.name), dataUrl })
        stored = result.asset.url
      }

      onChange(stored)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Upload failed')
    } finally {
      setBusy(false)
      setProgress(null)
      setSplit(null)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  // A clip stored as one file (an older upload, or a split that failed) can be
  // split in place: the file is already on the server, no need to pick it again.
  const splitStoredClip = async () => {
    if (!onFrames || !url) return
    setError('')
    setSplitDone('')
    setBusy(true)
    setSplit('Downloading clip…')
    try {
      const response = await fetch(resolveMediaUrl(url))
      if (!response.ok) throw new Error(`the clip could not be downloaded (${response.status})`)
      const blob = await response.blob()
      const filename = (url.split('?')[0].split('/').pop() || 'clip').replace(/[^A-Za-z0-9._-]/g, '-')
      const file = new File([blob], filename, { type: blob.type || 'video/mp4' })
      const manifest = await splitClipIntoFrames(file, {
        slug: safeMediaName(filename).replace(/\.[^.]+$/, ''),
        onProgress: (step) =>
          setSplit(
            step.phase === 'extract'
              ? `Splitting frame ${step.done}/${step.total}`
              : `Uploading frame ${step.done}/${step.total}`,
          ),
      })
      onFrames(manifest)
      onChange('')
      setSplitDone(
        `Frame sequence ready: ${manifest.count} frames at ${manifest.fps} fps (${manifest.width}×${manifest.height}). The video file is no longer used — save the clip to keep it.`,
      )
    } catch (cause) {
      setError(
        `The clip could not be split (${cause instanceof Error ? cause.message : 'unknown error'}).`,
      )
    } finally {
      setBusy(false)
      setSplit(null)
    }
  }

  const videoUrl = /\.(mp4|webm|mov)(?:$|[?#])/i.test(url)

  return (
    <div className="mt-2 space-y-2">
      <input
        value={url}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        placeholder="/media/... or https://..."
        className={inputClass}
      />
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={accept ?? 'image/*,video/mp4,video/webm'}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void upload(file)
          }}
        />
        <Button size="sm" variant="secondary" onClick={() => inputRef.current?.click()} disabled={disabled || busy}>
          {split ?? (busy ? (progress === null ? 'Uploading…' : `Uploading ${progress}%`) : 'Upload file')}
        </Button>
        <Button size="sm" variant="ghost" onClick={openLibrary} disabled={disabled}>
          Library
        </Button>
        {onFrames && videoUrl ? (
          <Button
            size="sm"
            variant={hasFrames ? 'ghost' : 'secondary'}
            onClick={() => void splitStoredClip()}
            disabled={disabled || busy}
          >
            {hasFrames ? 'Rebuild frames' : 'Build frames'}
          </Button>
        ) : null}
        {url ? (
          <button
            type="button"
            onClick={() => {
              onChange('')
              onFrames?.(null)
            }}
            disabled={disabled}
            className="text-xs text-bone-400 hover:text-white"
          >
            Clear
          </button>
        ) : null}
        <span className="text-[0.6rem] text-bone-500">
          {note ?? 'PNG, JPEG, WebP, AVIF, GIF, SVG, MP4, WebM'}
          {maxBytes ? ` · max ${Math.round(maxBytes / (1024 * 1024))} MB` : ''}
        </span>
      </div>

      {url ? (
        /\.(mp4|webm)$/i.test(url) ? (
          <video src={resolveMediaUrl(url)} controls className="mt-2 max-h-40 w-full rounded-lg border border-white/10" />
        ) : (
          <img src={resolveMediaUrl(url)} alt="" className="mt-2 h-24 w-auto rounded-lg border border-white/10 object-cover" />
        )
      ) : null}

      {splitDone ? (
        <p className="text-[0.65rem] leading-4 text-bone-300">{splitDone}</p>
      ) : null}

      {error ? <Notice>{error}</Notice> : null}

      {library ? (
        <div className="rounded-xl border border-white/12 p-3">
          <div className="flex items-center justify-between">
            <span className={labelClass}>Media library</span>
            <button type="button" onClick={() => setLibrary(null)} className="text-xs text-bone-400 hover:text-white">
              Close
            </button>
          </div>
          {library.length === 0 ? (
            <p className="mt-2 text-xs text-bone-400">No uploads yet. Use “Upload file” to add one.</p>
          ) : (
            <div className="mt-2 grid max-h-56 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
              {library.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    onChange(asset.url)
                    setLibrary(null)
                  }}
                  className="overflow-hidden rounded-lg border border-white/10 hover:border-brand-400"
                  title={asset.key}
                >
                  {asset.mimeType.startsWith('image/') ? (
                    <img src={resolveMediaUrl(asset.url)} alt={asset.alt ?? asset.key} className="h-16 w-full object-cover" />
                  ) : (
                    <span className="grid h-16 place-items-center bg-white/5 text-[0.6rem] text-bone-300">{asset.mimeType}</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
