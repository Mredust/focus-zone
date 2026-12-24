'use client'

import { useSyncExternalStore } from 'react'
import type { Todo, FocusRecord, ActiveTimer } from './types'
import type { BackupData } from './backup'
import { generateId } from './id'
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
}

export type FocusStore = {
  getState(): FocusState
  subscribe(listener: () => void): () => void
  hydrate(): void
  addTodo(title: string, now?: number): boolean
  updateTodoTitle(id: string, title: string): boolean
  completeTodo(id: string, now?: number): boolean
  deleteTodo(id: string, now?: number): boolean
  startTimer(todoId: string, now?: number): StartTimerResult
  pauseTimer(now?: number): boolean
  resumeTimer(now?: number): boolean
  finishTimer(now?: number): FinishTimerResult
  addRecords(records: FocusRecord[]): boolean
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
  const listeners = new Set<() => void>()

  function setState(next: FocusState) {
    state = next
    for (const listener of listeners) listener()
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
    return writeTodos(todos)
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
    return todosOk && timerOk
  }

  function completeTodo(id: string, now: number = Date.now()): boolean {
    if (!state.todos.some((t) => t.id === id)) return false
    const auto = autoFinishForTodo(id, now)
    const todos = state.todos.map((t) => (t.id === id ? { ...t, completed: true } : t))
    setState({ ...state, todos, activeTimer: auto.activeTimer, focusRecords: auto.focusRecords })
    return writeTodos(todos) && auto.persisted
  }

  function deleteTodo(id: string, now: number = Date.now()): boolean {
    if (!state.todos.some((t) => t.id === id)) return false
    const auto = autoFinishForTodo(id, now)
    const todos = state.todos.filter((t) => t.id !== id)
    setState({ ...state, todos, activeTimer: auto.activeTimer, focusRecords: auto.focusRecords })
    return writeTodos(todos) && auto.persisted
  }

  function startTimer(todoId: string, now: number = Date.now()): StartTimerResult {
    if (state.activeTimer) return 'blocked'
    const todo = state.todos.find((t) => t.id === todoId && !t.completed)
    if (!todo) return 'blocked'
    const activeTimer = beginTimer(todo, now)
    setState({ ...state, activeTimer })
    return writeActiveTimer(activeTimer) ? 'started' : 'storage-error'
  }

  function pauseTimer(now: number = Date.now()): boolean {
    const timer = state.activeTimer
    if (!timer || !timer.running) return true
    const activeTimer = pauseTimerState(timer, now)
    setState({ ...state, activeTimer })
    return writeActiveTimer(activeTimer)
  }

  function resumeTimer(now: number = Date.now()): boolean {
    const timer = state.activeTimer
    if (!timer || timer.running) return true
    const activeTimer = resumeTimerState(timer, now)
    setState({ ...state, activeTimer })
    return writeActiveTimer(activeTimer)
  }

  function finishTimer(now: number = Date.now()): FinishTimerResult {
    const timer = state.activeTimer
    if (!timer) return { record: null, persisted: true }
    const record = finishTimerState(timer, now, generateId())
    const focusRecords = record ? [...state.focusRecords, record] : state.focusRecords
    setState({ ...state, activeTimer: null, focusRecords })
    let persisted = writeActiveTimer(null)
    if (record) persisted = writeFocusRecords(focusRecords) && persisted
    return { record, persisted }
  }

  function addRecords(records: FocusRecord[]): boolean {
    if (records.length === 0) return true
    const focusRecords = [...state.focusRecords, ...records]
    setState({ ...state, focusRecords })
    return writeFocusRecords(focusRecords)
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
    return todosOk && recordsOk && timerOk
  }

  function clearAll(): boolean {
    const persisted = clearAllData()
    setState({ hydrated: true, todos: [], activeTimer: null, focusRecords: [] })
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
    addTodo,
    updateTodoTitle,
    completeTodo,
    deleteTodo,
    startTimer,
    pauseTimer,
    resumeTimer,
    finishTimer,
    addRecords,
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
