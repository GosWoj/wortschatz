export const sizes = [5, 10, 20, 50]
export function SessionLength({ size, resize }: { size: number; resize: (n: number) => void }) {
  return (
    <div className="switch sizes" role="group" aria-label="Session length">
      {sizes.map((n) => (
        <button key={n} aria-pressed={size === n} onClick={() => resize(n)}>
          {n}
        </button>
      ))}
    </div>
  )
}
