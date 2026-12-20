import { useEffect, useState } from 'react'
export function useScrollNavigation() {
  const [showTop, setShowTop] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const app = document.querySelector('.app')!
    function updateTopButton() {
      setShowTop(window.scrollY >= 2 * window.innerHeight)
    }
    function scroll() {
      updateTopButton()
      const y = Math.max(0, window.scrollY)
      if (Math.abs(y - last) < 9 && y > 65) return
      app.classList.toggle('scrolled', y > 65 && y > last)
      last = y
    }
    updateTopButton()
    window.addEventListener('resize', updateTopButton)
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      window.removeEventListener('resize', updateTopButton)
      window.removeEventListener('scroll', scroll)
      app.classList.remove('scrolled')
    }
  }, [])
  return showTop
}
