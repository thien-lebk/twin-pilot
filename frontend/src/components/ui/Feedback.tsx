import type { ReactNode } from 'react'
import { Spinner } from './Icons'

export function LoadingScreen({ label = 'Preparing the view' }: { label?: string }) {
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-transparent backdrop-blur-sm">
      <div className="flex flex-col items-center gap-4">
        <Spinner className="h-8 w-8 animate-spin text-brand-400" />
        <p className="eyebrow">{label}</p>
      </div>
    </div>
  )
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  action,
}: {
  title?: string
  message: string
  action?: ReactNode
}) {
  return (
    <div className="grid min-h-[60vh] place-items-center px-6">
      <div className="max-w-md text-center">
        <p className="eyebrow mb-3">Unable to load</p>
        <h1 className="text-3xl font-medium tracking-tight text-bone-50">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-bone-300">{message}</p>
        {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
      </div>
    </div>
  )
}
