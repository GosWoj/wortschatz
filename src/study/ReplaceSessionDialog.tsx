import type { RefObject } from 'react'
import type { Session } from './session.ts'
export function ReplaceSessionDialog({
  paused,
  dialog,
  onClose,
  replace,
}: {
  paused: Session
  dialog: RefObject<HTMLDialogElement | null>
  onClose: () => void
  replace: () => void
}) {
  return (
    <dialog
      ref={dialog}
      className="replace-session"
      aria-labelledby="replace-title"
      aria-describedby="replace-description"
      onClose={onClose}
    >
      <h2 id="replace-title">Start a new session?</h2>
      <p id="replace-description">
        This will replace {paused.mode} (question {paused.index + 1} of {paused.run.length}). Your
        completed answers still count.
      </p>
      <div>
        <button className="box" onClick={() => dialog.current?.close()}>
          Keep paused
        </button>
        <button
          className="primary"
          onClick={() => {
            dialog.current?.close()
            replace()
          }}
        >
          Start new
        </button>
      </div>
    </dialog>
  )
}
