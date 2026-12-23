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

export function readTodos(): Todo[] {
  const data = parseJson(STORAGE_KEYS.todos)
  return Array.isArray(data) ? (data as Todo[]) : []
}

export function readFocusRecords(): FocusRecord[] {
  const data = parseJson(STORAGE_KEYS.focusRecords)
  return Array.isArray(data) ? (data as FocusRecord[]) : []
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

export function clearAllData(): void {
  removeKey(STORAGE_KEYS.todos)
  removeKey(STORAGE_KEYS.activeTimer)
  removeKey(STORAGE_KEYS.focusRecords)
}
