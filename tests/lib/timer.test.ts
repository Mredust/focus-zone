import { describe, it, expect } from 'vitest'
import { elapsedSeconds, beginTimer, pauseTimer, resumeTimer, finishTimer } from '@/lib/timer'
import type { ActiveTimer } from '@/lib/types'

const running: ActiveTimer = { todoId: 't1', title: '整理周报', startAt: 100_000, accumulatedSec: 10, running: true }

it('running 按墙钟续算，paused 停在累计秒数', () => {
  expect(elapsedSeconds(running, 105_500)).toBe(15)
  expect(elapsedSeconds({ ...running, running: false }, 999_999)).toBe(10)
})

it('时钟回拨时不出现负数', () => {
  expect(elapsedSeconds({ ...running, startAt: 200_000 }, 100_000)).toBe(10)
})

it('beginTimer 生成累计为 0 的运行中计时', () => {
  expect(beginTimer({ id: 't1', title: '整理周报' }, 1000)).toEqual({
    todoId: 't1', title: '整理周报', startAt: 1000, accumulatedSec: 0, running: true,
  })
})

it('pause 固化累计秒数，resume 从当前时刻继续', () => {
  const paused = pauseTimer(running, 105_900)
  expect(paused).toEqual({ ...running, accumulatedSec: 15, running: false, startAt: 105_900 })
  expect(resumeTimer(paused, 200_000)).toEqual({ ...running, accumulatedSec: 15, running: true, startAt: 200_000 })
})

it('finishTimer 生成记录：startAt = endAt - durationSec*1000', () => {
  expect(finishTimer(running, 150_000, 'r1')).toEqual({
    id: 'r1', todoId: 't1', title: '整理周报', startAt: 90_000, endAt: 150_000, durationSec: 60,
  })
})

it('不足 1 分钟（60 秒）返回 null；恰好 60 秒生成记录；暂停时按 accumulatedSec 判断', () => {
  expect(finishTimer({ ...running, startAt: 100_000, accumulatedSec: 0 }, 100_900, 'r3')).toBeNull()
  expect(finishTimer({ ...running, accumulatedSec: 59, running: false }, 500_000, 'r2')).toBeNull()
  expect(finishTimer({ ...running, accumulatedSec: 60, running: false }, 500_000, 'r4')).toEqual({
    id: 'r4', todoId: 't1', title: '整理周报', startAt: 440_000, endAt: 500_000, durationSec: 60,
  })
})
