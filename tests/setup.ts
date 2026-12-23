import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

if (typeof window !== 'undefined' && !('PointerEvent' in window)) {
  // jsdom 不提供 PointerEvent，用 MouseEvent 以便指针事件带上 clientX/clientY
  // @ts-expect-error 测试环境 polyfill
  window.PointerEvent = MouseEvent
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
