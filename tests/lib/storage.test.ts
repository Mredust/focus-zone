import { describe, it, expect, vi } from 'vitest'
import {
  STORAGE_KEYS, readTodos, readFocusRecords, readActiveTimer,
  writeTodos, writeFocusRecords, writeActiveTimer, clearAllData,
} from '@/lib/storage'
import type { Todo, ActiveTimer } from '@/lib/types'

const todo: Todo = { id: 't1', title: '整理周报', createdAt: 1000, completed: false }
const timer: ActiveTimer = { todoId: 't1', title: '整理周报', startAt: 2000, accumulatedSec: 5, running: true }

it('缺失 key 时返回空默认值', () => {
  expect(readTodos()).toEqual([])
  expect(readFocusRecords()).toEqual([])
  expect(readActiveTimer()).toBeNull()
})

it('损坏的 JSON 回退默认值且不抛错', () => {
  localStorage.setItem(STORAGE_KEYS.todos, '{bad')
  expect(readTodos()).toEqual([])
})

it('activeTimer 形状不符时返回 null', () => {
  localStorage.setItem(STORAGE_KEYS.activeTimer, JSON.stringify({ todoId: 't1' }))
  expect(readActiveTimer()).toBeNull()
})

it('写入后可原样读回', () => {
  expect(writeTodos([todo])).toBe(true)
  expect(readTodos()).toEqual([todo])
  writeActiveTimer(timer)
  expect(readActiveTimer()).toEqual(timer)
  expect(writeTodos([todo])).toBe(true)
  writeFocusRecords([{ id: 'r1', todoId: 't1', title: '整理周报', startAt: 1000, endAt: 61000, durationSec: 60 }])
  expect(readFocusRecords()).toHaveLength(1)
})

it('setItem 抛错时写入返回 false', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  expect(writeTodos([todo])).toBe(false)
  expect(writeFocusRecords([])).toBe(false)
  expect(writeActiveTimer(timer)).toBe(false)
})

it('数组内条目形状不符时过滤非法项', () => {
  localStorage.setItem(
    STORAGE_KEYS.todos,
    JSON.stringify([null, { id: 't1', title: 'ok', createdAt: 1, completed: false }, { id: 2 }, 'x']),
  )
  expect(readTodos()).toEqual([{ id: 't1', title: 'ok', createdAt: 1, completed: false }])
  localStorage.setItem(
    STORAGE_KEYS.focusRecords,
    JSON.stringify([null, { id: 'r1', todoId: 't1', title: 'ok', startAt: 0, endAt: 1000, durationSec: 1 }, { id: 'bad' }]),
  )
  expect(readFocusRecords()).toHaveLength(1)
})

it('removeItem 抛错时 clearAllData 返回 false', () => {
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('denied') })
  expect(clearAllData()).toBe(false)
})

it('writeActiveTimer(null) 删除 key，clearAllData 清空三个 key', () => {
  writeTodos([todo]); writeActiveTimer(timer); writeFocusRecords([])
  expect(writeActiveTimer(null)).toBe(true)
  expect(localStorage.getItem(STORAGE_KEYS.activeTimer)).toBeNull()
  writeActiveTimer(timer)
  clearAllData()
  expect(localStorage.getItem(STORAGE_KEYS.todos)).toBeNull()
  expect(localStorage.getItem(STORAGE_KEYS.activeTimer)).toBeNull()
  expect(localStorage.getItem(STORAGE_KEYS.focusRecords)).toBeNull()
})
