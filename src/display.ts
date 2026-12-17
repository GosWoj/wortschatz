import { useState } from 'react'

export const layouts = ['Cards', 'List', 'Compact'] as const
export type Layout = (typeof layouts)[number]

export function useDisplay() {
  const [layout, change] = useState<Layout>(() => {
    try {
      return layouts.find((l) => l === localStorage.getItem('wort-layout')) ?? 'Cards'
    } catch {
      return 'Cards'
    }
  })
  const [hidden, hide] = useState(() => {
    try {
      return localStorage.getItem('wort-hide-english') === 'true'
    } catch {
      return false
    }
  })
  const [temporary, warn] = useState(false)
  function persist(key: string, value: string) {
    try {
      localStorage.setItem(key, value)
    } catch {
      warn(true)
    }
  }
  function setLayout(value: Layout) {
    change(value)
    persist('wort-layout', value)
  }
  function toggleEnglish() {
    hide(!hidden)
    persist('wort-hide-english', String(!hidden))
  }
  return { layout, setLayout, hidden, toggleEnglish, temporary }
}
export type Display = ReturnType<typeof useDisplay>
