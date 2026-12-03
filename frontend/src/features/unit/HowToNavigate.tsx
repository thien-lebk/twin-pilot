import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Compass, Hand, MapIcon, Move, ZoomIn } from '../../components/ui/Icons'

const tips = [
  { icon: Hand, title: 'Swipe', text: 'Drag with one finger, or click and drag, to look around.' },
  { icon: ZoomIn, title: 'Scroll', text: 'Scroll or pinch to move closer to the interior.' },
  { icon: MapIcon, title: 'Rooms', text: 'Select a room tab or a floor-plan hotspot to move through the apartment.' },
  { icon: Move, title: 'Move around', text: 'Use the hotspot markers inside the space to step into the next room.' },
  { icon: Compass, title: 'Move up/down', text: 'Drag vertically to look toward the ceiling or the floor.' },
]

export function HowToNavigate({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="How to navigate" eyebrow="2BR Type 1A">
      <div className="p-6">
        <p className="max-w-lg text-sm leading-6 text-bone-300">
          This is a full 360° view. Move through the apartment the same way you would look around a room.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {tips.map((tip) => {
            const Icon = tip.icon
            return (
              <div key={tip.title} className="rounded-2xl border border-white/10 bg-white/4 p-4">
                <Icon className="h-5 w-5 text-brand-400" />
                <p className="mt-3 text-sm font-medium text-bone-50">{tip.title}</p>
                <p className="mt-1 text-xs leading-5 text-bone-300">{tip.text}</p>
              </div>
            )
          })}
        </div>
        <Button className="mt-6 w-full" size="lg" onClick={onClose}>
          Start exploring
        </Button>
      </div>
    </Modal>
  )
}
