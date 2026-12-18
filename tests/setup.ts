/// <reference types="vitest/jsdom" />
import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

beforeEach(() => {
  // Node 25 exposes a separate localStorage global. Always use the simulated browser's store.
  vi.stubGlobal('localStorage', jsdom.window.localStorage)
  vi.stubGlobal('scrollTo', vi.fn())
  // jsdom has no layout or native modal focus management.
  HTMLElement.prototype.scrollTo = vi.fn()
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function () {
      this.open = false
      this.dispatchEvent(new Event('close'))
    }
  }
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  localStorage.clear()
})
