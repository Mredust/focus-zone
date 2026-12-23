import { describe, it, expect } from 'vitest'
import { summarize, summarizeDay, aggregateByTitle, largestRemainder, activeDayCount, averageDailySec } from '@/lib/stats'
import type { FocusRecord } from '@/lib/types'

const rec = (title: string, durationSec: number, endAt: number): FocusRecord => ({
  id: `${title}-${endAt}`, todoId: title, title, startAt: endAt - durationSec * 1000, endAt, durationSec,
})

it('summarize 汇总时长与次数', () => {
  expect(summarize([rec('A', 60, 1), rec('B', 120, 2)])).toEqual({ totalSec: 180, count: 2 })
})

it('summarizeDay 按本地自然日与 endAt 判定', () => {
  const today = new Date(2026, 11, 23, 12, 0).getTime()
  const startOfDay = new Date(2026, 11, 23, 0, 0, 0, 0).getTime()
  const endOfDay = new Date(2026, 11, 23, 23, 59, 59, 999).getTime()
  const records = [
    rec('A', 60, startOfDay), rec('B', 30, endOfDay),
    rec('C', 60, startOfDay - 1), rec('D', 60, endOfDay + 1),
  ]
  expect(summarizeDay(records, today)).toEqual({ totalSec: 90, count: 2 })
})

it('activeDayCount 与 averageDailySec 按有记录的自然日计算', () => {
  const day1 = new Date(2026, 11, 23, 10, 0).getTime()
  const day2 = new Date(2026, 11, 22, 23, 0).getTime()
  expect(activeDayCount([])).toBe(0)
  expect(averageDailySec([])).toBe(0)
  const records = [rec('A', 3600, day1), rec('B', 1800, day1), rec('C', 1800, day2)]
  expect(activeDayCount(records)).toBe(2)
  expect(averageDailySec(records)).toBe(3600)
})

it('aggregateByTitle 按标题合并、降序，超过 5 组归为其他', () => {
  const records = ['a', 'b', 'c', 'd', 'e', 'f'].map((t, i) => rec(t, (6 - i) * 60, 1000 + i))
  records.push(rec('a', 60, 2000))
  const result = aggregateByTitle(records)
  expect(result.map((s) => s.title)).toEqual(['a', 'b', 'c', 'd', 'e', '其他'])
  expect(result.map((s) => s.durationSec)).toEqual([420, 300, 240, 180, 120, 60])
  expect(result.reduce((sum, s) => sum + s.percent, 0)).toBe(100)
})

it('分组数 ≤ 5 不产生其他；时长相同按标题升序；单分类 100%', () => {
  expect(aggregateByTitle([rec('b', 60, 2), rec('a', 60, 1)]).map((s) => s.title)).toEqual(['a', 'b'])
  expect(aggregateByTitle([rec('a', 10, 1), rec('b', 10, 2)]).map((s) => s.title)).toEqual(['a', 'b'])
  expect(aggregateByTitle([rec('a', 10, 1)])).toEqual([{ title: 'a', durationSec: 10, percent: 100 }])
})

it('无记录返回空数组', () => {
  expect(aggregateByTitle([])).toEqual([])
})

it('largestRemainder 保证合计 100', () => {
  expect(largestRemainder([1, 1, 1])).toEqual([34, 33, 33])
  expect(largestRemainder([1, 1, 1, 1, 1, 1])).toEqual([17, 17, 17, 17, 16, 16])
  expect(largestRemainder([0, 0])).toEqual([0, 0])
})
