import { LayoutGrid, List, AlignJustify } from 'lucide-react'
import { layouts, type Display } from '../shared/display.ts'
const viewIcons = { Cards: LayoutGrid, List, Compact: AlignJustify }
export function WordLayout({ display: d }: { display: Display }) {
  return (
    <div className="switch" role="group" aria-label="Word layout">
      {layouts.map((name) => {
        const Icon = viewIcons[name]
        return (
          <button
            key={name}
            title={name}
            aria-label={name}
            aria-pressed={d.layout === name}
            onClick={() => d.setLayout(name)}
          >
            <Icon size={16} />
            <span>{name}</span>
          </button>
        )
      })}
    </div>
  )
}
