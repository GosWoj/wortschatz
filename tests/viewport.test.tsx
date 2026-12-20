import { render, screen, act } from '@testing-library/react'
import { test, vi, expect } from 'vitest'
import { useAnswerViewport } from '../src/study/useAnswerViewport'
function Form() {
  return (
    <form ref={useAnswerViewport()}>
      <input aria-label="Answer" />
    </form>
  )
}
test('a shrinking keyboard viewport reveals the focused form and cleans up when closed', () => {
  vi.useFakeTimers()
  const viewport = Object.assign(new EventTarget(), { height: 400, offsetTop: 10 })
  vi.stubGlobal('visualViewport', viewport)
  vi.stubGlobal('scrollBy', vi.fn())
  const view = render(<Form />)
  const input = screen.getByLabelText('Answer')
  const form = input.closest('form')!
  Object.defineProperty(form, 'getClientRects', { value: () => [new DOMRect()] })
  vi.spyOn(form, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 390, 220, 70))
  function resize() {
    viewport.dispatchEvent(new Event('resize'))
    act(() => {
      vi.advanceTimersByTime(32)
    })
  }
  resize()
  expect(scrollBy).not.toHaveBeenCalled()
  input.focus()
  resize()
  expect(scrollBy).toHaveBeenCalledWith(0, 62)
  expect(form.style.marginBottom).toBe(window.innerHeight - 410 + 'px')
  viewport.height = window.innerHeight
  resize()
  expect(form.style.marginBottom).toBe('0px')
  view.unmount()
  resize()
  expect(scrollBy).toHaveBeenCalledOnce()
})
