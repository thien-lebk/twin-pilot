import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'

export type AsyncData<T> = {
  data: T | null
  loading: boolean
  error: Error | null
  reload: () => void
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value))
}

export function useAsyncData<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList = [],
): AsyncData<T> {
  const loadRef = useRef(load)
  loadRef.current = load
  const [version, setVersion] = useState(0)
  const [state, setState] = useState<Omit<AsyncData<T>, 'reload'>>({
    data: null,
    loading: true,
    error: null,
  })

  useEffect(() => {
    const controller = new AbortController()
    setState({ data: null, loading: true, error: null })

    loadRef.current(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ data, loading: false, error: null })
      },
      (error: unknown) => {
        if (controller.signal.aborted) return
        setState({ data: null, loading: false, error: toError(error) })
      },
    )

    return () => controller.abort()
  }, [...deps, version])

  const reload = useCallback(() => setVersion((value) => value + 1), [])

  return { ...state, reload }
}
