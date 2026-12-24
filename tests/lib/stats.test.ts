import { describe, it, expect } from 'vitest'
import {
  summarize, summarizeDay, aggregateByTitle, largestRemainder, activeDayCount, averageDailySec,
  rangeBounds, customRange, filterByRange, dailySeries, monthlyHeatmap,
} from '@/lib/stats'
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

it('rangeBounds 计算日/周（周一起）/月边界', () => {
  const now = new Date(2026, 11, 23, 12, 0).getTime() // 周三
  expect(rangeBounds('day', now)).toEqual({
    start: new Date(2026, 11, 23, 0, 0, 0, 0).getTime(),
    end: new Date(2026, 11, 23, 23, 59, 59, 999).getTime(),
  })
  expect(rangeBounds('week', now)).toEqual({
    start: new Date(2026, 11, 21, 0, 0, 0, 0).getTime(),
    end: new Date(2026, 11, 27, 23, 59, 59, 999).getTime(),
  })
  expect(rangeBounds('month', now)).toEqual({
    start: new Date(2026, 11, 1, 0, 0, 0, 0).getTime(),
    end: new Date(2026, 11, 31, 23, 59, 59, 999).getTime(),
  })
})

it('customRange 解析日期并支持起止互换，非法输入返回 null', () => {
  expect(customRange('2026-12-23', '2026-12-20')).toEqual({
    start: new Date(2026, 11, 20, 0, 0, 0, 0).getTime(),
    end: new Date(2026, 11, 23, 23, 59, 59, 999).getTime(),
  })
  expect(customRange('', '2026-12-20')).toBeNull()
  expect(customRange('2026-02-30', '2026-03-01')).toBeNull()
})

it('filterByRange 按 endAt 闭区间过滤', () => {
  const range = { start: 100, end: 200 }
  const records = [rec('a', 10, 100), rec('b', 10, 200), rec('c', 10, 99), rec('d', 10, 201)]
  expect(filterByRange(records, range).map((r) => r.title)).toEqual(['a', 'b'])
})

it('dailySeries 生成近 N 天每日分钟数（无记录日为 0，窗口外不计）', () => {
  const now = new Date(2026, 11, 23, 12, 0).getTime()
  const today = new Date(2026, 11, 23, 9, 0).getTime()
  const yesterday = new Date(2026, 11, 22, 9, 0).getTime()
  const old = new Date(2026, 11, 10, 9, 0).getTime()
  const points = dailySeries([rec('A', 1800, today), rec('B', 3600, yesterday), rec('C', 600, old)], 7, now)
  expect(points).toHaveLength(7)
  expect(points[0].dayStart).toBe(new Date(2026, 11, 17, 0, 0, 0, 0).getTime())
  expect(points[6].dayStart).toBe(new Date(2026, 11, 23, 0, 0, 0, 0).getTime())
  expect(points.map((p) => p.minutes)).toEqual([0, 0, 0, 0, 0, 60, 30])
})

it('monthlyHeatmap 返回当月每天分钟数（仅统计本月）', () => {
  const now = new Date(2026, 11, 23, 12, 0).getTime()
  const records = [
    rec('A', 360, new Date(2026, 11, 18, 10, 0).getTime()),
    rec('B', 408 * 60, new Date(2026, 11, 18, 11, 0).getTime()),
    rec('C', 60, new Date(2026, 11, 1, 9, 0).getTime()),
    rec('D', 1200, new Date(2026, 10, 30, 9, 0).getTime()),
  ]
  const cells = monthlyHeatmap(records, now)
  expect(cells).toHaveLength(31)
  expect(cells[0]).toMatchObject({ day: 1, minutes: 1 })
  expect(cells[0].dayStart).toBe(new Date(2026, 11, 1, 0, 0, 0, 0).getTime())
  expect(cells[17]).toMatchObject({ day: 18, minutes: 414 })
  expect(cells[22]).toMatchObject({ day: 23, minutes: 0 })
})

it('monthlyHeatmap 按自然月天数（平年 2 月 28 天）', () => {
  const cells = monthlyHeatmap([], new Date(2026, 1, 10, 12, 0).getTime())
  expect(cells).toHaveLength(28)
  expect(cells[27].day).toBe(28)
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
