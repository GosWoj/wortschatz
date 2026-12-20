import { useReducer, useRef, useState, useLayoutEffect } from 'react'
import { type Rating } from '../model.ts'
import { type Card } from './practice.ts'
import { encodeSession, readSession, sessionKey } from './session.ts'
import { withRetry } from './adaptive.ts'

import type { Session } from './session.ts'
const initial = {
  run: null as Card[] | null,
  index: 0,
  answer: '',
  shown: false,
  errors: [] as number[],
  hard: [] as number[],
}
export type Round = typeof initial
export type Action =
  | { type: 'reset' }
  | { type: 'start'; cards: Card[] }
  | { type: 'resume'; saved: Session }
  | { type: 'draft'; answer: string }
  | { type: 'flip' }
  | { type: 'submit'; answer: string; wrong: boolean }
  | { type: 'advance'; rating: Rating; selfRated: boolean; daily: boolean; quiz: boolean }
export function transition(state: Round, action: Action): Round {
  const { index, errors, hard, run } = state
  switch (action.type) {
    case 'reset':
      return initial
    case 'start':
      return { ...initial, run: action.cards }
    case 'resume': {
      const { run, index, answer, shown, errors, hard = [] } = action.saved
      return { run, index, answer, shown, errors, hard }
    }
    case 'draft':
      return { ...state, answer: action.answer }
    case 'flip':
      return { ...state, shown: !state.shown }
    case 'submit':
      return state.shown
        ? state
        : {
            ...state,
            shown: true,
            answer: action.answer,
            errors: action.wrong ? [...errors, index] : errors,
          }
    case 'advance': {
      if (!run || !state.shown) return state
      const { rating, selfRated, daily, quiz } = action
      const wrong = selfRated && rating === 0
      const retry = (!quiz && rating < 2) || (daily && (wrong || errors.includes(index)))
      return {
        ...initial,
        index: index + 1,
        run: retry ? withRetry(run, index, daily) : run,
        errors: wrong ? [...errors, index] : errors,
        hard: !quiz && rating === 1 ? [...hard, index] : hard,
      }
    }
  }
}
export function useSession(
  {
    daily,
    quiz,
    sentences,
    mode,
  }: Pick<Session, 'quiz' | 'sentences' | 'mode'> & { daily: boolean },
  restore: (saved: Session) => void,
) {
  const [session, dispatch] = useReducer(transition, initial)
  const { run, index, answer, shown, errors, hard } = session
  const [paused, pause] = useState(() => readSession(daily))
  const [saveError, report] = useState(false)
  const key = sessionKey(daily)
  // Batch draft edits. Flush the last one on navigation, page hide or pause.
  const pendingWrite = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    function flush() {
      pendingWrite.current?.()
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])
  useLayoutEffect(() => {
    pendingWrite.current = null
    if (!run) return
    function persist() {
      pendingWrite.current = null
      if (!run) return
      try {
        if (index === run.length) {
          localStorage.removeItem(key)
          pause(null)
        } else
          localStorage.setItem(
            key,
            encodeSession({ run, index, answer, shown, quiz, sentences, mode, errors, hard }),
          )
      } catch {
        report(true)
      }
    }
    if (!answer || shown) {
      persist()
      return
    }
    pendingWrite.current = persist
    const timer = window.setTimeout(persist, 200)
    return () => window.clearTimeout(timer)
  }, [run, index, answer, shown, quiz, sentences, mode, errors, hard, key])
  function resume() {
    if (!paused) return
    restore(paused)
    dispatch({ type: 'resume', saved: paused })
    pause(null)
    window.scrollTo(0, 0)
  }
  function stop() {
    pendingWrite.current?.()
    if (run) pause({ run, index, answer, shown, quiz, sentences, mode, errors, hard })
    dispatch({ type: 'reset' })
    window.scrollTo(0, 0)
  }
  function discard() {
    try {
      localStorage.removeItem(key)
    } catch {
      report(true)
    }
    pause(null)
  }
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState<(() => void) | null>(null)
  function requestStart(action: () => void) {
    if (!paused) return action()
    setPending(() => action)
    dialog.current?.showModal()
  }
  return {
    paused,
    saveError,
    resume,
    stop,
    discard,
    dialog,
    requestStart,
    session,
    dispatch,
    pending: { action: pending, clear: () => setPending(null) },
  }
}
