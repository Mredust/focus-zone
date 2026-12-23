import type { Todo, FocusRecord, ActiveTimer } from './types'

export const STORAGE_KEYS = {
  todos: 'fz_todos',
  activeTimer: 'fz_active_timer',
  focusRecords: 'fz_focus_records',
} as const

function parseJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function removeKey(key: string): boolean {
  try {
    localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

function isTodo(value: unknown): value is Todo {
  if (typeof value !== 'object' || value === null) return false
  const t = value as Record<string, unknown>
  return (
    typeof t.id === 'string' &&
    typeof t.title === 'string' &&
    typeof t.createdAt === 'number' &&
    typeof t.completed === 'boolean'
  )
}

function isFocusRecord(value: unknown): value is FocusRecord {
  if (typeof value !== 'object' || value === null) return false
  const r = value as Record<string, unknown>
  return (
    typeof r.id === 'string' &&
    typeof r.todoId === 'string' &&
    typeof r.title === 'string' &&
    typeof r.startAt === 'number' &&
    typeof r.endAt === 'number' &&
    typeof r.durationSec === 'number'
  )
}

export function readTodos(): Todo[] {
  const data = parseJson(STORAGE_KEYS.todos)
  return Array.isArray(data) ? data.filter(isTodo) : []
}

export function readFocusRecords(): FocusRecord[] {
  const data = parseJson(STORAGE_KEYS.focusRecords)
  return Array.isArray(data) ? data.filter(isFocusRecord) : []
}

export function readActiveTimer(): ActiveTimer | null {
  const data = parseJson(STORAGE_KEYS.activeTimer)
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null
  const t = data as Record<string, unknown>
  if (
    typeof t.todoId !== 'string' ||
    typeof t.title !== 'string' ||
    typeof t.startAt !== 'number' ||
    typeof t.accumulatedSec !== 'number' ||
    typeof t.running !== 'boolean'
  ) {
    return null
  }
  return {
    todoId: t.todoId,
    title: t.title,
    startAt: t.startAt,
    accumulatedSec: t.accumulatedSec,
    running: t.running,
  }
}

export function writeTodos(todos: Todo[]): boolean {
  return writeJson(STORAGE_KEYS.todos, todos)
}

export function writeFocusRecords(records: FocusRecord[]): boolean {
  return writeJson(STORAGE_KEYS.focusRecords, records)
}

export function writeActiveTimer(timer: ActiveTimer | null): boolean {
  if (timer === null) return removeKey(STORAGE_KEYS.activeTimer)
  return writeJson(STORAGE_KEYS.activeTimer, timer)
}

export function clearAllData(): boolean {
  const todosOk = removeKey(STORAGE_KEYS.todos)
  const timerOk = removeKey(STORAGE_KEYS.activeTimer)
  const recordsOk = removeKey(STORAGE_KEYS.focusRecords)
  return todosOk && timerOk && recordsOk
}
