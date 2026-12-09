import { useState } from 'react'
import { FrameSequencePlayer } from '../components/transitions/FrameSequencePlayer'
import type { FrameSequenceManifest } from '../data/types'
import { Button } from '../components/ui/Button'
import { resolveMediaUrl } from '../lib/adminApi'

type Props = {
  /** The record's value: an object, or the JSON string the editor is typing. */
  manifest: FrameSequenceManifest | string | null | undefined
}

function readManifest(value: Props['manifest']): FrameSequenceManifest | null {
  if (!value) return null
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value)
      return readManifest(parsed as FrameSequenceManifest)
    } catch {
      return null
    }
  }
  return value.count > 0 ? value : null
}

/**
 * Plays a clip the way the site will: the same canvas player, at the same speed,
 * forward and backwards. Editors check the move here instead of guessing from a
 * JSON manifest.
 */
export function ClipPreview({ manifest }: Props) {
  // Nothing plays until the editor asks for it: an editor opens this to check a
  // frame or read the numbers, not to have a video start under the cursor.
  const [mode, setMode] = useState<'forward' | 'reverse' | null>(null)
  const [run, setRun] = useState(0)

  const play = (next: 'forward' | 'reverse') => {
    setMode(next)
    setRun((value) => value + 1)
  }

  // Frames stored in a private media store are API paths; the preview runs on the
  // site's origin, so they need the API in front of them.
  const stored = readManifest(manifest)
  const playable = stored ? { ...stored, frames: stored.frames?.map(resolveMediaUrl) } : null

  if (!playable || !playable.count) {
    return (
      <p className="text-xs leading-5 text-bone-400">
        No frame sequence yet. Upload a video in <span className="text-bone-200">Video Base</span> — it
        is split into frames in this browser and stored as frames only.
      </p>
    )
  }

  // The still the move would open on for the direction that was played last.
  const stillFrame = mode === 'reverse' ? playable.frames?.at(-1) : playable.frames?.[0]

  return (
    <div className="space-y-3">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-ink-950">
        {mode ? (
          <FrameSequencePlayer
            key={`${run}-${mode}`}
            base=""
            manifest={playable}
            reverse={mode === 'reverse'}
            onEnded={() => setMode(null)}
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center">
            {stillFrame ? (
              <img src={resolveMediaUrl(stillFrame)} alt="" className="absolute inset-0 size-full object-cover opacity-70" />
            ) : null}
            <span className="relative rounded-full bg-black/45 px-3 py-1 text-[0.68rem] text-bone-200 backdrop-blur-sm">
              Press play to preview
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={mode === 'forward' ? 'secondary' : 'ghost'} onClick={() => play('forward')}>
          Play forward
        </Button>
        <Button size="sm" variant={mode === 'reverse' ? 'secondary' : 'ghost'} onClick={() => play('reverse')}>
          Play reverse
        </Button>
        <span className="text-[0.62rem] text-bone-500">
          {playable.count} frames · {playable.width}×{playable.height} · {playable.fps} fps
          {' · '}
          {((playable.count / playable.fps) * 1000).toFixed(0)} ms each way
        </span>
      </div>
    </div>
  )
}
