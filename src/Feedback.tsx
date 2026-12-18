import { CircleCheck, CircleX, MessageCircleQuestion } from 'lucide-react'
import { Sound } from './shared.tsx'
import type { Card } from './practice.ts'

export function Feedback({
  card,
  answer,
  correct,
  compare,
}: {
  card: Card
  answer: string
  correct: boolean
  compare: boolean
}) {
  return (
    <div className="feedback">
      {!correct && (
        <div className={compare ? 'compare' : 'incorrect'}>
          <strong>
            {compare ? <MessageCircleQuestion size={20} /> : <CircleX size={20} />}
            {compare ? 'Your answer' : 'Incorrect'}
          </strong>
          <div>{answer}</div>
        </div>
      )}
      <div className="correct">
        <strong>
          <CircleCheck size={20} />
          {correct ? 'Correct!' : compare ? 'Example answer' : 'Correct answer'}
        </strong>
        <div>
          {card.answer} <Sound value={card.speak} />
        </div>
      </div>
      {compare && <p>Does your wording have the same meaning and level of formality?</p>}
      {!correct && !compare && (
        <small>Retry at the end of this session or review in 10 minutes.</small>
      )}
    </div>
  )
}
