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
