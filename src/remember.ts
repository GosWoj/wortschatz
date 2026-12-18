import { useEffect, useState } from 'react'
import type { Filters } from './model.ts'

export function useFilters(key: string, defaults: Filters) {
  const [filters, set] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (
        saved &&
        Object.keys(defaults).every((k) => typeof saved[k] === typeof defaults[k as keyof Filters])
      )
        return saved as Filters
    } catch {
      /* Fall back to the full collection. */
    }
    return defaults
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(filters))
    } catch {
      /* Keep the in-memory filters. */
    }
  }, [filters, key])
  return [filters, set] as const
}
