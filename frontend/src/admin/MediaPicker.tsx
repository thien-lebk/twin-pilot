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
import { Notice, inputClass, labelClass } from './ui'

type Props = {
  value: unknown
  onChange: (value: unknown) => void
  disabled?: boolean
  /** File types the picker offers. Defaults to images plus MP4/WebM. */
  accept?: string
  /** One line under the buttons, for fields with a specific path convention. */
  note?: string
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

export function MediaPicker({ value, onChange, disabled, accept, note }: Props) {
  const url = typeof value === 'string' ? value : ''
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [library, setLibrary] = useState<MediaAssetRecord[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [maxBytes, setMaxBytes] = useState<number | null>(null)

  useEffect(() => {
    mediaConfig()
      .then((config) => setMaxBytes(config.maxBytes))
      .catch(() => setMaxBytes(null))
  }, [])

  const openLibrary = async () => {    setError('')
    try {
      const result = await listCollection('MediaAsset', { limit: 120 })
      setLibrary(result.items as unknown as MediaAssetRecord[])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the media library')
    }
  }

  const upload = async (file: File) => {
    setError('')
    setBusy(true)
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
        onChange(registered.asset.url)
        return
      }

      const dataUrl = await readAsDataUrl(file)
      const result = await uploadMedia({ filename: safeMediaName(file.name), dataUrl })
      onChange(result.asset.url)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Upload failed')
    } finally {
      setBusy(false)
      setProgress(null)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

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
          {busy ? (progress === null ? 'Uploading…' : `Uploading ${progress}%`) : 'Upload file'}
        </Button>
        <Button size="sm" variant="ghost" onClick={openLibrary} disabled={disabled}>
          Library
        </Button>
        {url ? (
          <button type="button" onClick={() => onChange('')} disabled={disabled} className="text-xs text-bone-400 hover:text-white">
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

      {error ? <Notice>{error}</Notice> : null}

      {library ? (
        <div className="rounded-xl border border-white/12 bg-ink-950/80 p-3">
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
