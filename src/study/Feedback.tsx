import { CircleCheck, CircleX, MessageCircleQuestion } from 'lucide-react'
import { Sound } from '../shared/shared.tsx'
import type { Card } from './practice.ts'

export function Feedback({
  card,
  answer,
  correct,
  compare,
  english,
}: {
  card: Card
  answer: string
  correct: boolean
  compare: boolean
  english: boolean
}) {
  return (
    <div className="feedback">
      {!correct && !!answer && (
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
          {card.solution ?? card.answer}{' '}
          <Sound value={english ? card.answer : card.speak} lang={english ? 'en' : 'de'} />
        </div>
      </div>
      {compare && <p>Does your wording have the same meaning and level of formality?</p>}
    </div>
  )
}
