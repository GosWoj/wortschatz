import { useLayoutEffect, useRef } from 'react'

// Some mobile keyboards shrink the layout, others only the visible viewport.
export function useAnswerViewport() {
  const form = useRef<HTMLFormElement>(null)
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    let frame = 0

    function reveal() {
      const current = form.current
      if (!current || !current.getClientRects().length) return
      const top = viewport?.offsetTop ?? 0
      const bottom = top + (viewport?.height ?? window.innerHeight)
      const inset = Math.max(0, window.innerHeight - bottom)
      current.style.marginBottom = inset + 'px'
      if (!current.contains(document.activeElement)) return
      const nav = document.querySelector('header nav')?.getBoundingClientRect()
      const available = nav && nav.top > top ? Math.min(bottom, nav.top) : bottom
      const box = current.getBoundingClientRect()
      const overflow = box.bottom + 12 - available
      if (overflow > 0) window.scrollBy(0, Math.ceil(overflow))
      else if (box.top < top + 8) window.scrollBy(0, Math.floor(box.top - top - 8))
    }
    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(reveal)
    }
    schedule()
    document.addEventListener('focusin', schedule)
    window.addEventListener('resize', schedule)
    viewport?.addEventListener('resize', schedule)
    viewport?.addEventListener('scroll', schedule)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('focusin', schedule)
      window.removeEventListener('resize', schedule)
      viewport?.removeEventListener('resize', schedule)
      viewport?.removeEventListener('scroll', schedule)
    }
  }, [])
  return form
}
