import { describe, it, expect } from 'vitest'
import { formatClock, formatDuration, formatDurationCN, formatDateTime, formatDayLabel, formatDateWithWeekday, formatShortDay, formatYearMonth } from '@/lib/format'

it('formatClock 补齐两位且小时可超过 99', () => {
  expect(formatClock(0)).toBe('00:00:00')
  expect(formatClock(3661)).toBe('01:01:01')
  expect(formatClock(360000)).toBe('100:00:00')
  expect(formatClock(-5)).toBe('00:00:00')
})

it('formatDuration 按 Xh Ym 截断到分钟', () => {
  expect(formatDuration(0)).toBe('0h 0m')
  expect(formatDuration(59)).toBe('0h 0m')
  expect(formatDuration(60)).toBe('0h 1m')
  expect(formatDuration(3661)).toBe('1h 1m')
  expect(formatDuration(45000)).toBe('12h 30m')
})

it('formatDurationCN 输出中文时长', () => {
  expect(formatDurationCN(0)).toBe('0分')
  expect(formatDurationCN(59)).toBe('0分')
  expect(formatDurationCN(60)).toBe('1分')
  expect(formatDurationCN(3661)).toBe('1小时1分')
  expect(formatDurationCN(45000)).toBe('12小时30分')
})

it('formatShortDay 输出 MM-dd（补零）', () => {
  expect(formatShortDay(new Date(2026, 11, 23, 10, 0).getTime())).toBe('12-23')
  expect(formatShortDay(new Date(2026, 0, 5, 10, 0).getTime())).toBe('01-05')
})

it('本地日期文案格式', () => {
  const ts = new Date(2026, 11, 23, 14, 5).getTime()
  expect(formatDateTime(ts)).toBe('12月23日 14:05')
  expect(formatDayLabel(ts)).toBe('12月23日')
  expect(formatDateWithWeekday(ts)).toBe('12月23日 周三')
})

it('formatYearMonth 输出 YYYY年M月', () => {
  expect(formatYearMonth(new Date(2026, 11, 23, 10, 0).getTime())).toBe('2026年12月')
  expect(formatYearMonth(new Date(2026, 0, 5, 10, 0).getTime())).toBe('2026年1月')
})
