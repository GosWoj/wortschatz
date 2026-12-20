import { useEffect, useState } from 'react'
import { z } from 'zod'
import type { Filters } from '../model.ts'

export function useFilters(key: string, defaults: Filters) {
  const [filters, set] = useState(() => {
    try {
      const shape = Object.fromEntries(
        Object.entries(defaults).map(([k, value]) => [
          k,
          typeof value === 'boolean' ? z.boolean() : z.string(),
        ]),
      )
      const result = z.object(shape).safeParse(JSON.parse(localStorage.getItem(key) ?? 'null'))
      if (result.success) return { ...defaults, ...result.data }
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
