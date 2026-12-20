import { useMemo } from 'react'
import type { Filters, Progress, Item } from '../model.ts'
import type { BrowseProps } from './Browse.tsx'
import { useBatches } from './useBatches.ts'
export function useCollection<T extends Item>(
  { filters, set, p }: BrowseProps & { p: Progress },
  collection: 'words' | 'phrases',
  filter: (filters: Filters, p: Progress) => T[],
  reset: () => void,
) {
  const list = useMemo(() => filter(filters, p), [filter, filters, p])
  const { resetLimit, ...batch } = useBatches(list.length, collection, JSON.stringify(filters))
  function patch(change: Partial<Filters>) {
    set({ ...filters, ...change })
    resetLimit()
    reset()
  }
  return { list, patch, ...batch }
}
export function LoadMore({
  edge,
  more,
  load,
}: Pick<ReturnType<typeof useBatches>, 'edge' | 'more' | 'load'>) {
  return more > 0 ? (
    <button className="box" ref={edge} onClick={load}>
      Load {more} more
    </button>
  ) : null
}
