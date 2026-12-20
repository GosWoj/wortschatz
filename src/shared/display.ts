import { useState } from 'react'

export const layouts = ['Cards', 'List', 'Compact'] as const
export type Layout = (typeof layouts)[number]

export const palettes = ['Terracotta', 'Lagoon', 'Plum', 'Original'] as const
export const details = ['Inline', 'Side panel'] as const

function read<T extends string>(key: string, choices: readonly [T, ...T[]]): T {
  try {
    const saved = localStorage.getItem(key)
    return choices.find((v) => v === saved) ?? choices[0]
  } catch {
    return choices[0]
  }
}

export function useDisplay() {
  const [layout, change] = useState(() => read('wort-layout', layouts))
  const [palette, paint] = useState(() => read('wort-palette', palettes))
  const [detail, choose] = useState(() => read('wort-detail', details))
  function setPalette(value: typeof palette) {
    paint(value)
    persist('wort-palette', value)
  }
  function setDetail(value: typeof detail) {
    choose(value)
    persist('wort-detail', value)
  }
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
  return {
    palette,
    setPalette,
    detail,
    setDetail,
    layout,
    setLayout,
    hidden,
    toggleEnglish,
    temporary,
  }
}
export type Display = ReturnType<typeof useDisplay>
