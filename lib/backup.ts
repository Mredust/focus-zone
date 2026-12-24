import type { Todo, FocusRecord, ActiveTimer } from './types'
import { generateId, isShortId } from './id'

export const BACKUP_APP = 'FocusZone'
export const BACKUP_SCHEMA_VERSION = 1

export type BackupData = {
  todos: Todo[]
  focusRecords: FocusRecord[]
  activeTimer: ActiveTimer | null
}

export type BackupFile = {
  app: typeof BACKUP_APP
  schemaVersion: typeof BACKUP_SCHEMA_VERSION
  exportedAt: string
  data: BackupData
}

export type ParseBackupResult =
  | { ok: true; data: BackupData }
  | { ok: false; error: string }

export function buildBackup(data: BackupData, now: number): BackupFile {
  return {
    app: BACKUP_APP,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date(now).toISOString(),
    data: {
      todos: data.todos,
      focusRecords: data.focusRecords,
      activeTimer: data.activeTimer,
    },
  }
}

export function backupFileName(now: number): string {
  const d = new Date(now)
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `focuszone-backup-${d.getFullYear()}-${month}-${day}.json`
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTodoLike(value: unknown): value is Todo {
  if (!isObject(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.createdAt === 'number' &&
    typeof value.completed === 'boolean'
  )
}

function isFocusRecordLike(value: unknown): value is FocusRecord {
  if (!isObject(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.todoId === 'string' &&
    typeof value.title === 'string' &&
    typeof value.startAt === 'number' &&
    typeof value.endAt === 'number' &&
    typeof value.durationSec === 'number'
  )
}

function isActiveTimerLike(value: unknown): value is ActiveTimer {
  if (!isObject(value)) return false
  return (
    typeof value.todoId === 'string' &&
    typeof value.title === 'string' &&
    typeof value.startAt === 'number' &&
    typeof value.accumulatedSec === 'number' &&
    typeof value.running === 'boolean'
  )
}

// 把导入数据的 id 统一规范为 8 位短 id，并保持待办、记录、计时之间的引用一致
function normalizeIds(
  todos: Todo[],
  records: FocusRecord[],
  activeTimer: ActiveTimer | null,
): BackupData {
  const used = new Set<string>()
  const claim = (id: string): string => {
    if (isShortId(id) && !used.has(id)) {
      used.add(id)
      return id
    }
    let next = generateId()
    while (used.has(next)) next = generateId()
    used.add(next)
    return next
  }

  const todoIdMap = new Map<string, string>()
  const normalizedTodos = todos.map((todo) => {
    const id = claim(todo.id)
    if (!todoIdMap.has(todo.id)) todoIdMap.set(todo.id, id)
    return { ...todo, id }
  })

  const mapTodoId = (oldId: string): string => {
    let mapped = todoIdMap.get(oldId)
    if (!mapped) {
      mapped = claim(oldId)
      todoIdMap.set(oldId, mapped)
    }
    return mapped
  }

  const normalizedRecords = records.map((record) => ({
    ...record,
    id: claim(record.id),
    todoId: mapTodoId(record.todoId),
  }))

  const normalizedTimer = activeTimer ? { ...activeTimer, todoId: mapTodoId(activeTimer.todoId) } : null

  return { todos: normalizedTodos, focusRecords: normalizedRecords, activeTimer: normalizedTimer }
}

// 校验数据结构但不改写 id；parseBackup 会在校验后规范化 id，云端接口直接保留原 id
export function validateBackupData(data: unknown): ParseBackupResult {
  if (!isObject(data) || !Array.isArray(data.todos) || !Array.isArray(data.focusRecords)) {
    return { ok: false, error: '备份数据格式无效' }
  }
  if (!data.todos.every(isTodoLike) || !data.focusRecords.every(isFocusRecordLike)) {
    return { ok: false, error: '备份数据格式无效' }
  }
  const timer = data.activeTimer ?? null
  if (timer !== null && !isActiveTimerLike(timer)) {
    return { ok: false, error: '备份数据格式无效' }
  }
  return {
    ok: true,
    data: {
      todos: data.todos,
      focusRecords: data.focusRecords,
      activeTimer: timer,
    },
  }
}

export function parseBackup(text: string): ParseBackupResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: '文件不是有效的 JSON' }
  }
  if (!isObject(raw)) return { ok: false, error: '备份文件格式无效' }
  if (raw.app !== BACKUP_APP) return { ok: false, error: '不是 FocusZone 备份文件' }
  if (raw.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return { ok: false, error: `不支持的备份版本：${String(raw.schemaVersion)}` }
  }
  const validated = validateBackupData(raw.data)
  if (!validated.ok) return validated
  const { todos, focusRecords, activeTimer } = validated.data
  return {
    ok: true,
    data: normalizeIds(todos, focusRecords, activeTimer),
  }
}
