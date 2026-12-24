import type { FocusRecord } from './types'

export type StatsSummary = {
  totalSec: number
  count: number
}

export type DistributionSlice = {
  title: string
  durationSec: number
  percent: number
}

export function summarize(records: FocusRecord[]): StatsSummary {
  return {
    totalSec: records.reduce((sum, r) => sum + r.durationSec, 0),
    count: records.length,
  }
}

export function isSameLocalDay(ts: number, ref: number): boolean {
  const a = new Date(ts)
  const b = new Date(ref)
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function summarizeDay(records: FocusRecord[], now: number): StatsSummary {
  return summarize(records.filter((r) => isSameLocalDay(r.endAt, now)))
}

export function activeDayCount(records: FocusRecord[]): number {
  const days = new Set<string>()
  for (const r of records) {
    const d = new Date(r.endAt)
    days.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`)
  }
  return days.size
}

export function averageDailySec(records: FocusRecord[]): number {
  const days = activeDayCount(records)
  if (days === 0) return 0
  return Math.round(summarize(records).totalSec / days)
}

export function largestRemainder(values: number[]): number[] {
  const total = values.reduce((sum, v) => sum + v, 0)
  if (total <= 0) return values.map(() => 0)
  const exact = values.map((v) => (v / total) * 100)
  const floors = exact.map((v) => Math.floor(v))
  const remaining = 100 - floors.reduce((sum, v) => sum + v, 0)
  const order = exact
    .map((v, index) => ({ index, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index)
  const result = [...floors]
  for (let k = 0; k < order.length && k < remaining; k++) {
    result[order[k].index] += 1
  }
  return result
}

export function aggregateByTitle(records: FocusRecord[], topN = 5): DistributionSlice[] {
  const total = records.reduce((sum, r) => sum + r.durationSec, 0)
  if (total <= 0) return []

  const byTitle = new Map<string, number>()
  for (const r of records) {
    byTitle.set(r.title, (byTitle.get(r.title) ?? 0) + r.durationSec)
  }

  const sorted = [...byTitle.entries()]
    .map(([title, durationSec]) => ({ title, durationSec }))
    .sort((a, b) => b.durationSec - a.durationSec || a.title.localeCompare(b.title, 'zh-CN'))

  let groups = sorted
  if (sorted.length > topN) {
    const top = sorted.slice(0, topN)
    const restSec = sorted.slice(topN).reduce((sum, g) => sum + g.durationSec, 0)
    groups = [...top, { title: '其他', durationSec: restSec }]
  }

  const percents = largestRemainder(groups.map((g) => g.durationSec))
  return groups.map((g, index) => ({
    title: g.title,
    durationSec: g.durationSec,
    percent: percents[index],
  }))
}

export type DateRange = {
  start: number
  end: number
}

export type RangeKey = 'day' | 'week' | 'month' | 'custom'

function startOfLocalDay(ts: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

function endOfLocalDay(ts: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime()
}

export function rangeBounds(key: Exclude<RangeKey, 'custom'>, now: number): DateRange {
  const base = new Date(now)
  if (key === 'day') {
    return { start: startOfLocalDay(now), end: endOfLocalDay(now) }
  }
  if (key === 'week') {
    // 以周一为一周起点
    const offset = (base.getDay() + 6) % 7
    const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() - offset)
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)
    return { start: monday.getTime(), end: endOfLocalDay(sunday.getTime()) }
  }
  const first = new Date(base.getFullYear(), base.getMonth(), 1)
  const last = new Date(base.getFullYear(), base.getMonth() + 1, 0)
  return { start: first.getTime(), end: endOfLocalDay(last.getTime()) }
}

export function customRange(startDate: string, endDate: string): DateRange | null {
  const parse = (value: string): number | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    if (!m) return null
    const year = Number(m[1])
    const month = Number(m[2])
    const day = Number(m[3])
    const date = new Date(year, month - 1, day)
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return null
    }
    return date.getTime()
  }
  const a = parse(startDate)
  const b = parse(endDate)
  if (a === null || b === null) return null
  return { start: Math.min(a, b), end: endOfLocalDay(Math.max(a, b)) }
}

export function filterByRange(records: FocusRecord[], range: DateRange): FocusRecord[] {
  return records.filter((r) => r.endAt >= range.start && r.endAt <= range.end)
}

export type DailyPoint = {
  dayStart: number
  durationSec: number
  minutes: number
}

export function dailySeries(records: FocusRecord[], days: number, now: number): DailyPoint[] {
  const todayStart = startOfLocalDay(now)
  const today = new Date(todayStart)
  const points: DailyPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
    const start = d.getTime()
    const end = endOfLocalDay(start)
    const durationSec = records.reduce(
      (sum, r) => (r.endAt >= start && r.endAt <= end ? sum + r.durationSec : sum),
      0,
    )
    points.push({ dayStart: start, durationSec, minutes: Math.round(durationSec / 60) })
  }
  return points
}

export type HeatCell = {
  dayStart: number
  day: number
  minutes: number
}

export function monthlyHeatmap(records: FocusRecord[], now: number): HeatCell[] {
  const base = new Date(now)
  const year = base.getFullYear()
  const month = base.getMonth()
  const perDay = new Map<number, number>()
  for (const r of records) {
    const d = new Date(r.endAt)
    if (d.getFullYear() === year && d.getMonth() === month) {
      const key = new Date(year, month, d.getDate()).getTime()
      perDay.set(key, (perDay.get(key) ?? 0) + r.durationSec)
    }
  }
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  return Array.from({ length: daysInMonth }, (_, i) => {
    const dayStart = new Date(year, month, i + 1).getTime()
    const sec = perDay.get(dayStart) ?? 0
    return { dayStart, day: i + 1, minutes: Math.round(sec / 60) }
  })
}
