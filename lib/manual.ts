import type { Todo, FocusRecord } from './types'
import { generateId } from './id'

export type ManualDurationInput = { todoId: string; minutes: number }

const MAX_MINUTES = 24 * 60

function parseDateParts(date: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const d = new Date(year, month, day)
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) return null
  return { year, month, day }
}

// 过去日期取当天中午 12 点；今天取当前时间，避免出现未来时间戳
export function manualRecordEndAt(date: string, now: number): number | null {
  const parts = parseDateParts(date)
  if (!parts) return null
  const today = new Date(now)
  if (
    parts.year === today.getFullYear() &&
    parts.month === today.getMonth() &&
    parts.day === today.getDate()
  ) {
    return now
  }
  return new Date(parts.year, parts.month, parts.day, 12, 0, 0, 0).getTime()
}

export function dayOffsetFromToday(date: string, now: number): number | null {
  const parts = parseDateParts(date)
  if (!parts) return null
  const today = new Date(now)
  const targetUtc = Date.UTC(parts.year, parts.month, parts.day)
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((targetUtc - todayUtc) / 86400000)
}

export function buildManualRecords(
  todos: Todo[],
  entries: ManualDurationInput[],
  date: string,
  now: number,
): FocusRecord[] {
  const endAt = manualRecordEndAt(date, now)
  if (endAt === null) return []
  const records: FocusRecord[] = []
  for (const entry of entries) {
    if (!Number.isFinite(entry.minutes) || entry.minutes <= 0) continue
    const todo = todos.find((t) => t.id === entry.todoId)
    if (!todo) continue
    const minutes = Math.min(Math.floor(entry.minutes), MAX_MINUTES)
    if (minutes <= 0) continue
    const durationSec = minutes * 60
    records.push({
      id: generateId(),
      todoId: todo.id,
      title: todo.title,
      startAt: endAt - durationSec * 1000,
      endAt,
      durationSec,
    })
  }
  return records
}
