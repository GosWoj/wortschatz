import { useEffect, useRef, useState } from 'react'

const size = 25
const throttleMs = 350

export function useBatches(total: number) {
  const [limit, setLimit] = useState(size)
  const edge = useRef<HTMLButtonElement>(null)
  const nextAllowed = useRef(0)
  const remaining = Math.max(0, total - limit)
  function resetLimit() {
    nextAllowed.current = 0
    setLimit(size)
  }
  useEffect(() => {
    const button = edge.current
    if (!remaining || !button || !window.IntersectionObserver) return
    let timer: number | undefined
    let active = true
    // One observer per batch. Disconnect before updating React so duplicate
    // intersection events cannot append a second batch during the same render.
    const observer = new IntersectionObserver((entries) => {
      if (!active) return
      if (!entries[entries.length - 1].isIntersecting) {
        window.clearTimeout(timer)
        timer = undefined
        return
      }
      if (timer !== undefined) return
      timer = window.setTimeout(
        () => {
          if (!active) return
          active = false
          observer.disconnect()
          nextAllowed.current = performance.now() + throttleMs
          setLimit(limit + size)
        },
        Math.max(0, nextAllowed.current - performance.now()),
      )
    })
    observer.observe(button)
    return () => {
      active = false
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [limit, remaining])
  return {
    limit,
    edge,
    resetLimit,
    more: Math.min(size, remaining),
    load: () => setLimit(limit + size),
  }
}
