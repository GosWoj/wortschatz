import { ratings, type Rating } from '../model.ts'
import { type Card } from './practice.ts'
import { type Props } from '../shared/shared.tsx'
import { ratingText } from './Flashcard'
export function RatingBar({
  p,
  card,
  advance,
}: Pick<Props, 'p'> & { card: Card; advance: (rating: Rating) => void }) {
  return (
    <div className="rating-bar">
      {ratings.map((r, i) => (
        <button key={r} className="box" onClick={() => advance(i as Rating)}>
          <span>
            <span className="wide">{i + 1} · </span>
            {r}
          </span>
          <small>{ratingText(i as Rating, card, p.entries[card.w.rank])}</small>
        </button>
      ))}
    </div>
  )
}
