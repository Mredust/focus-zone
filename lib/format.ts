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

export function formatDuration(totalSec: number): string {
  const sec = clampSec(totalSec)
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  return `${h}h ${m}m`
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
