'use client'

import { useSyncExternalStore } from 'react'
import type { Todo, FocusRecord, ActiveTimer } from './types'
import type { BackupData } from './backup'
import { generateId } from './id'
import { fetchRemoteState, pushRemoteState } from './remote'
import {
  readTodos, readFocusRecords, readActiveTimer,
  writeTodos, writeFocusRecords, writeActiveTimer, clearAllData,
} from './storage'
import {
  beginTimer,
  pauseTimer as pauseTimerState,
  resumeTimer as resumeTimerState,
  finishTimer as finishTimerState,
} from './timer'

export type FocusState = {
  hydrated: boolean
  todos: Todo[]
  activeTimer: ActiveTimer | null
  focusRecords: FocusRecord[]
}

export type StartTimerResult = 'started' | 'blocked' | 'storage-error'

export type FinishTimerResult = {
  record: FocusRecord | null
  persisted: boolean
  // 任务已不存在或其它设备已结算时静默关闭，不记录也不提示
  skipped?: boolean
}

export type FocusStore = {
  getState(): FocusState
  subscribe(listener: () => void): () => void
  hydrate(): void
  syncFromRemote(): Promise<boolean>
  isRemoteEnabled(): boolean
  addTodo(title: string, now?: number): boolean
  updateTodoTitle(id: string, title: string): boolean
  completeTodo(id: string, now?: number): boolean
  deleteTodo(id: string, now?: number): boolean
  startTimer(todoId: string, now?: number): StartTimerResult
  pauseTimer(now?: number): boolean
  resumeTimer(now?: number): boolean
  finishTimer(now?: number): FinishTimerResult
  finishTimerSynced(now?: number): Promise<FinishTimerResult>
  addRecords(records: FocusRecord[]): boolean
  deleteRecord(id: string): boolean
  importData(data: BackupData): boolean
  clearAll(): boolean
}

function normalizeTitle(title: string): string | null {
  const trimmed = title.trim()
  const length = [...trimmed].length
  if (length < 1 || length > 50) return null
  return trimmed
}

export function createFocusStore(): FocusStore {
  let state: FocusState = { hydrated: false, todos: [], activeTimer: null, focusRecords: [] }
  let remoteEnabled = false
  const listeners = new Set<() => void>()

  function setState(next: FocusState) {
    state = next
    for (const listener of listeners) listener()
  }

  function snapshot(): BackupData {
    return { todos: state.todos, focusRecords: state.focusRecords, activeTimer: state.activeTimer }
  }

  function pushSnapshot() {
    if (!remoteEnabled) return
    void pushRemoteState(snapshot())
  }

  function applyRemote(remote: BackupData, activeTimer: ActiveTimer | null) {
    writeTodos(remote.todos)
    writeFocusRecords(remote.focusRecords)
    writeActiveTimer(activeTimer)
    setState({
      hydrated: true,
      todos: remote.todos,
      activeTimer,
      focusRecords: remote.focusRecords,
    })
  }

  // 从云端拉取持久化数据：云端为空而本地有数据时把本地数据上传；云端不可用时退回纯本地模式
  async function syncFromRemote(): Promise<boolean> {
    const remote = await fetchRemoteState()
    if (!remote) return false
    remoteEnabled = true
    const local = snapshot()
    const remoteEmpty =
      remote.todos.length === 0 && remote.focusRecords.length === 0 && remote.activeTimer === null
    const localHasData =
      local.todos.length > 0 || local.focusRecords.length > 0 || local.activeTimer !== null
    if (remoteEmpty && localHasData) {
      void pushRemoteState(local)
      return true
    }
    applyRemote(remote, remote.activeTimer)
    return true
  }

  function autoFinishForTodo(todoId: string, now: number) {
    const timer = state.activeTimer
    if (!timer || timer.todoId !== todoId) {
      return { activeTimer: timer, focusRecords: state.focusRecords, persisted: true }
    }
    const record = finishTimerState(timer, now, generateId())
    const focusRecords = record ? [...state.focusRecords, record] : state.focusRecords
    let persisted = writeActiveTimer(null)
    if (record) persisted = writeFocusRecords(focusRecords) && persisted
    return { activeTimer: null, focusRecords, persisted }
  }

  function hydrate() {
    const todos = [...readTodos()].sort((a, b) => b.createdAt - a.createdAt)
    setState({
      hydrated: true,
      todos,
      activeTimer: readActiveTimer(),
      focusRecords: readFocusRecords(),
    })
  }

  function addTodo(title: string, now: number = Date.now()): boolean {
    const normalized = normalizeTitle(title)
    if (normalized === null) return false
    const todo: Todo = { id: generateId(), title: normalized, createdAt: now, completed: false }
    const todos = [todo, ...state.todos]
    setState({ ...state, todos })
    const persisted = writeTodos(todos)
    pushSnapshot()
    return persisted
  }

  function updateTodoTitle(id: string, title: string): boolean {
    const normalized = normalizeTitle(title)
    if (normalized === null) return false
    if (!state.todos.some((t) => t.id === id)) return false
    const todos = state.todos.map((t) => (t.id === id ? { ...t, title: normalized } : t))
    let activeTimer = state.activeTimer
    let timerChanged = false
    if (activeTimer && activeTimer.todoId === id) {
      activeTimer = { ...activeTimer, title: normalized }
      timerChanged = true
    }
    setState({ ...state, todos, activeTimer })
    const todosOk = writeTodos(todos)
    const timerOk = timerChanged ? writeActiveTimer(activeTimer) : true
    pushSnapshot()
    return todosOk && timerOk
  }

  function completeTodo(id: string, now: number = Date.now()): boolean {
    if (!state.todos.some((t) => t.id === id)) return false
    const auto = autoFinishForTodo(id, now)
    const todos = state.todos.map((t) => (t.id === id ? { ...t, completed: true } : t))
    setState({ ...state, todos, activeTimer: auto.activeTimer, focusRecords: auto.focusRecords })
    const persisted = writeTodos(todos) && auto.persisted
    pushSnapshot()
    return persisted
  }

  function deleteTodo(id: string, now: number = Date.now()): boolean {
    if (!state.todos.some((t) => t.id === id)) return false
    const auto = autoFinishForTodo(id, now)
    const todos = state.todos.filter((t) => t.id !== id)
    setState({ ...state, todos, activeTimer: auto.activeTimer, focusRecords: auto.focusRecords })
    const persisted = writeTodos(todos) && auto.persisted
    pushSnapshot()
    return persisted
  }

  function startTimer(todoId: string, now: number = Date.now()): StartTimerResult {
    if (state.activeTimer) return 'blocked'
    const todo = state.todos.find((t) => t.id === todoId && !t.completed)
    if (!todo) return 'blocked'
    const activeTimer = beginTimer(todo, now)
    setState({ ...state, activeTimer })
    const persisted = writeActiveTimer(activeTimer)
    pushSnapshot()
    return persisted ? 'started' : 'storage-error'
  }

  function pauseTimer(now: number = Date.now()): boolean {
    const timer = state.activeTimer
    if (!timer || !timer.running) return true
    const activeTimer = pauseTimerState(timer, now)
    setState({ ...state, activeTimer })
    const persisted = writeActiveTimer(activeTimer)
    pushSnapshot()
    return persisted
  }

  function resumeTimer(now: number = Date.now()): boolean {
    const timer = state.activeTimer
    if (!timer || timer.running) return true
    const activeTimer = resumeTimerState(timer, now)
    setState({ ...state, activeTimer })
    const persisted = writeActiveTimer(activeTimer)
    pushSnapshot()
    return persisted
  }

  function finishTimer(now: number = Date.now()): FinishTimerResult {
    const timer = state.activeTimer
    if (!timer) return { record: null, persisted: true, skipped: true }
    // 结算前确认任务仍存在；不存在则静默关闭计时，不累加记录
    if (!state.todos.some((t) => t.id === timer.todoId)) {
      setState({ ...state, activeTimer: null })
      const persisted = writeActiveTimer(null)
      pushSnapshot()
      return { record: null, persisted, skipped: true }
    }
    const record = finishTimerState(timer, now, generateId())
    const focusRecords = record ? [...state.focusRecords, record] : state.focusRecords
    setState({ ...state, activeTimer: null, focusRecords })
    let persisted = writeActiveTimer(null)
    if (record) persisted = writeFocusRecords(focusRecords) && persisted
    pushSnapshot()
    return { record, persisted }
  }

  // 结算前先与云端核对：其它设备已结束计时或任务已不存在时，静默关闭本地残留计时，避免重复累加
  async function finishTimerSynced(now: number = Date.now()): Promise<FinishTimerResult> {
    const timer = state.activeTimer
    if (!timer) return { record: null, persisted: true, skipped: true }
    const remote = await fetchRemoteState()
    if (remote) {
      remoteEnabled = true
      const remoteTimer = remote.activeTimer
      const stillActive =
        remoteTimer !== null &&
        remoteTimer.todoId === timer.todoId &&
        remoteTimer.startAt === timer.startAt
      const todoExists = remote.todos.some((t) => t.id === timer.todoId)
      if (!stillActive || !todoExists) {
        const activeTimer = todoExists ? remote.activeTimer : null
        applyRemote(remote, activeTimer)
        if (!todoExists && remoteTimer) pushSnapshot()
        return { record: null, persisted: true, skipped: true }
      }
      applyRemote(remote, remote.activeTimer)
    }
    return finishTimer(now)
  }

  function addRecords(records: FocusRecord[]): boolean {
    if (records.length === 0) return true
    const focusRecords = [...state.focusRecords, ...records]
    setState({ ...state, focusRecords })
    const persisted = writeFocusRecords(focusRecords)
    pushSnapshot()
    return persisted
  }

  function deleteRecord(id: string): boolean {
    if (!state.focusRecords.some((r) => r.id === id)) return false
    const focusRecords = state.focusRecords.filter((r) => r.id !== id)
    setState({ ...state, focusRecords })
    const persisted = writeFocusRecords(focusRecords)
    pushSnapshot()
    return persisted
  }

  function importData(data: BackupData): boolean {
    const todosOk = writeTodos(data.todos)
    const recordsOk = writeFocusRecords(data.focusRecords)
    const timerOk = writeActiveTimer(data.activeTimer)
    setState({
      hydrated: true,
      todos: data.todos,
      activeTimer: data.activeTimer,
      focusRecords: data.focusRecords,
    })
    pushSnapshot()
    return todosOk && recordsOk && timerOk
  }

  function clearAll(): boolean {
    const persisted = clearAllData()
    setState({ hydrated: true, todos: [], activeTimer: null, focusRecords: [] })
    pushSnapshot()
    return persisted
  }

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    hydrate,
    syncFromRemote,
    isRemoteEnabled: () => remoteEnabled,
    addTodo,
    updateTodoTitle,
    completeTodo,
    deleteTodo,
    startTimer,
    pauseTimer,
    resumeTimer,
    finishTimer,
    finishTimerSynced,
    addRecords,
    deleteRecord,
    importData,
    clearAll,
  }
}

export const focusStore = createFocusStore()

const SERVER_STATE: FocusState = { hydrated: false, todos: [], activeTimer: null, focusRecords: [] }

function getServerSnapshot(): FocusState {
  return SERVER_STATE
}

export function useFocusState(): FocusState {
  return useSyncExternalStore(focusStore.subscribe, focusStore.getState, getServerSnapshot)
}
