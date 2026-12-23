import { describe, it, expect } from 'vitest'
import { decideSwipe } from '@/lib/gesture'

it('左滑超过阈值打开，右滑超过阈值关闭', () => {
  expect(decideSwipe(200, 100, 140, 102)).toBe('open')
  expect(decideSwipe(100, 100, 150, 98)).toBe('close')
})

it('位移不足或纵向主导时不做处理', () => {
  expect(decideSwipe(200, 100, 180, 100)).toBe('none')
  expect(decideSwipe(200, 100, 150, 160)).toBe('none')
  expect(decideSwipe(200, 100, 160, 100)).toBe('none')
})
