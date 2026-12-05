import { useState, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

type PlanFrameProps = {
  src: string
  alt: string
  /** Width ÷ height of the image, used to reserve the box before the image loads. */
  aspect?: number
  className?: string
  children?: ReactNode
}

/**
 * The floor-plan box every room marker is positioned against. Markers use
 * percentages of this element, so it has to match the drawn image exactly: the
 * measured image ratio replaces the declared `aspect` as soon as it loads, which
 * keeps a wrong Plan Aspect from shifting every room on the plan.
 */
export function PlanFrame({ src, alt, aspect, className, children }: PlanFrameProps) {
  const [ratio, setRatio] = useState<number | undefined>(aspect && aspect > 0 ? aspect : undefined)

  return (
    <div className={cn('relative', className)}>
      <div className="relative w-full" style={{ aspectRatio: ratio }}>
        <img
          src={src}
          alt={alt}
          draggable={false}
          onLoad={(event) => {
            const image = event.currentTarget
            if (image.naturalWidth > 0 && image.naturalHeight > 0) {
              setRatio(image.naturalWidth / image.naturalHeight)
            }
          }}
          className="absolute inset-0 h-full w-full select-none object-contain"
        />
        {children}
      </div>
    </div>
  )
}
