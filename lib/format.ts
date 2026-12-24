const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function clampSec(totalSec: number): number {
  return Math.max(0, Math.floor(totalSec))
}

export function formatClock(totalSec: number): string {
  const sec = clampSec(totalSec)
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`
}

export function durationParts(totalSec: number): { hours: number; minutes: number } {
  const sec = clampSec(totalSec)
  return { hours: Math.floor(sec / 3600), minutes: Math.floor((sec % 3600) / 60) }
}

export function formatDuration(totalSec: number): string {
  const { hours, minutes } = durationParts(totalSec)
  return `${hours}h ${minutes}m`
}

export function formatDurationCN(totalSec: number): string {
  const { hours, minutes } = durationParts(totalSec)
  return hours > 0 ? `${hours}小时${minutes}分` : `${minutes}分`
}

export function formatDayLabel(ts: number): string {
  const d = new Date(ts)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export function formatDateTime(ts: number): string {
  const d = new Date(ts)
  return `${formatDayLabel(ts)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function formatDateWithWeekday(ts: number): string {
  const d = new Date(ts)
  return `${formatDayLabel(ts)} ${WEEKDAYS[d.getDay()]}`
}

export function formatShortDay(ts: number): string {
  const d = new Date(ts)
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${month}-${day}`
}

export function formatYearMonth(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}年${d.getMonth() + 1}月`
}
