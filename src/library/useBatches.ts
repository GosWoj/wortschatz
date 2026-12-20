import { z } from 'zod'
import { useLayoutEffect, useEffect, useRef, useState } from 'react'

const size = 25
const throttleMs = 350

type Position = { limit: number; signature: string; rank?: string; offset?: number; y: number }
export function useBatches(total: number, collection: string, signature: string) {
  const key = 'wort-position-' + collection
  const [saved] = useState<Position | null>(() => {
    try {
      const position = z.object({
        signature: z.literal(signature),
        limit: z.int().min(size).max(1000),
        y: z.number(),
        rank: z.string().optional(),
        offset: z.number().optional(),
      })
      return position.parse(JSON.parse(localStorage.getItem(key) ?? 'null'))
    } catch {
      /* Returning to the top is safe. */
    }
    return null
  })
  const [limit, setLimit] = useState(saved?.limit ?? size)
  const latest = useRef({ limit, signature })
  latest.current = { limit, signature }
  useLayoutEffect(() => {
    function save() {
      const y = window.scrollY
      const item =
        y > 160
          ? Array.from(document.querySelectorAll<HTMLElement>('article[data-item]')).find(
              (el) => el.getBoundingClientRect().bottom > 135,
            )
          : undefined
      try {
        localStorage.setItem(
          key,
          JSON.stringify({
            ...latest.current,
            y,
            rank: item?.dataset.item,
            offset: item?.getBoundingClientRect().top,
          }),
        )
      } catch {
        /* Storage may be disabled. */
      }
    }
    const anchor =
      saved?.rank && /^\d+$/.test(saved.rank)
        ? document.querySelector('[data-item="' + saved.rank + '"]')
        : null
    const restore = () =>
      window.scrollTo(
        0,
        anchor && saved
          ? anchor.getBoundingClientRect().top + scrollY - (saved.offset ?? 135)
          : (saved?.y ?? 0),
      )
    restore()
    const before = scrollY
    if (anchor)
      void document.fonts.ready.then(() => {
        if (anchor.isConnected && scrollY === before) restore()
      })
    window.addEventListener('pagehide', save)
    return () => {
      save()
      window.removeEventListener('pagehide', save)
    }
  }, [key, saved])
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
