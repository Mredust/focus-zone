import { describe, it, expect, vi } from 'vitest'
import { createFocusStore } from '@/lib/store'
import { readFocusRecords, readTodos, readActiveTimer, writeTodos, writeFocusRecords, STORAGE_KEYS } from '@/lib/storage'
import { isShortId } from '@/lib/id'

it('hydrate 读取本地数据并按创建时间倒序', () => {
  writeTodos([
    { id: 'old', title: '旧', createdAt: 100, completed: false },
    { id: 'new', title: '新', createdAt: 200, completed: false },
  ])
  const store = createFocusStore()
  expect(store.getState().hydrated).toBe(false)
  store.hydrate()
  expect(store.getState().hydrated).toBe(true)
  expect(store.getState().todos.map((t) => t.id)).toEqual(['new', 'old'])
})

it('addTodo 去空格、置顶，拒绝空标题与超 50 字', () => {
  const store = createFocusStore(); store.hydrate()
  expect(store.addTodo('  写周报  ', 1000)).toBe(true)
  expect(store.addTodo('读书', 2000)).toBe(true)
  expect(store.getState().todos.map((t) => t.title)).toEqual(['读书', '写周报'])
  expect(store.addTodo('   ', 3000)).toBe(false)
  expect(store.addTodo('字'.repeat(51), 4000)).toBe(false)
  expect(store.getState().todos).toHaveLength(2)
})

it('updateTodoTitle 同步更新活跃计时标题', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('写周报', 1000)
  const id = store.getState().todos[0].id
  store.startTimer(id, 2000)
  expect(store.updateTodoTitle(id, '写日报')).toBe(true)
  expect(store.getState().todos[0].title).toBe('写日报')
  expect(store.getState().activeTimer?.title).toBe('写日报')
})

it('startTimer 互斥：已有活跃计时返回 blocked', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000); store.addTodo('B', 1001)
  const [b, a] = store.getState().todos
  expect(store.startTimer(a.id, 2000)).toBe('started')
  expect(store.startTimer(b.id, 3000)).toBe('blocked')
  expect(store.getState().activeTimer?.todoId).toBe(a.id)
})

it('finishTimer 生成记录并清除计时；不足 1 分钟不生成记录', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000)
  const id = store.getState().todos[0].id
  store.startTimer(id, 10_000)
  expect(store.finishTimer(10_000)).toEqual({ record: null, persisted: true })
  expect(store.getState().activeTimer).toBeNull()
  store.startTimer(id, 20_000)
  expect(store.finishTimer(79_000)).toEqual({ record: null, persisted: true })
  expect(readFocusRecords()).toHaveLength(0)
  store.startTimer(id, 100_000)
  const result = store.finishTimer(160_000)
  expect(result.record?.durationSec).toBe(60)
  expect(result.persisted).toBe(true)
  expect(readFocusRecords()).toHaveLength(1)
})

it('完成/删除正在计时的待办会先自动保存记录，不足 1 分钟则不保存', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000); store.addTodo('B', 1001); store.addTodo('C', 1002)
  const [c, b, a] = store.getState().todos
  store.startTimer(a.id, 10_000)
  expect(store.completeTodo(a.id, 70_000)).toBe(true)
  expect(store.getState().todos.find((t) => t.id === a.id)?.completed).toBe(true)
  expect(store.getState().focusRecords[0]).toMatchObject({ todoId: a.id, durationSec: 60 })
  store.startTimer(b.id, 20_000)
  expect(store.deleteTodo(b.id, 24_000)).toBe(true)
  expect(store.getState().todos.some((t) => t.id === b.id)).toBe(false)
  expect(store.getState().focusRecords).toHaveLength(1)
  store.startTimer(c.id, 30_000)
  expect(store.deleteTodo(c.id, 90_000)).toBe(true)
  expect(store.getState().focusRecords).toHaveLength(2)
  expect(store.getState().focusRecords[1]).toMatchObject({ todoId: c.id, durationSec: 60 })
  expect(store.getState().activeTimer).toBeNull()
})

it('写入失败时返回 false / storage-error，但内存状态仍更新', () => {
  const store = createFocusStore(); store.hydrate()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  expect(store.addTodo('A', 1000)).toBe(false)
  expect(store.getState().todos).toHaveLength(1)
  expect(store.startTimer(store.getState().todos[0].id, 2000)).toBe('storage-error')
  expect(store.getState().activeTimer).not.toBeNull()
})

it('removeItem 失败时 clearAll 返回 false 且内存仍清空', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000)
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('denied') })
  expect(store.clearAll()).toBe(false)
  expect(store.getState()).toMatchObject({ todos: [], activeTimer: null, focusRecords: [] })
})

it('新增待办与生成的专注记录 id 均为 8 位，且记录 todoId 指向待办', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000)
  const todo = store.getState().todos[0]
  expect(isShortId(todo.id)).toBe(true)
  store.startTimer(todo.id, 10_000)
  const { record } = store.finishTimer(75_000)
  expect(record).not.toBeNull()
  expect(isShortId(record!.id)).toBe(true)
  expect(record!.todoId).toBe(todo.id)
  expect(isShortId(record!.todoId)).toBe(true)
})

it('importData 覆盖内存与本地存储，写入失败返回 false 但内存仍更新', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('旧数据', 1000)
  const data = {
    todos: [{ id: 'ab12cd34', title: '导入待办', createdAt: 5000, completed: false }],
    focusRecords: [
      { id: 'ef56gh78', todoId: 'ab12cd34', title: '导入待办', startAt: 0, endAt: 60000, durationSec: 60 },
    ],
    activeTimer: { todoId: 'ab12cd34', title: '导入待办', startAt: 7000, accumulatedSec: 0, running: true },
  }
  expect(store.importData(data)).toBe(true)
  expect(store.getState()).toMatchObject(data)
  expect(readTodos()).toEqual(data.todos)
  expect(readFocusRecords()).toEqual(data.focusRecords)
  expect(readActiveTimer()).toEqual(data.activeTimer)

  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  const next = { todos: [], focusRecords: [], activeTimer: null }
  expect(store.importData(next)).toBe(false)
  expect(store.getState()).toMatchObject(next)
})

it('结算时任务已不存在则静默关闭计时，不保存记录', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000)
  const id = store.getState().todos[0].id
  store.startTimer(id, 10_000)
  writeTodos([])
  store.hydrate()
  expect(store.getState().activeTimer).not.toBeNull()
  const result = store.finishTimer(70_000)
  expect(result).toEqual({ record: null, persisted: true, skipped: true })
  expect(store.getState().activeTimer).toBeNull()
  expect(store.getState().focusRecords).toHaveLength(0)
  expect(readFocusRecords()).toHaveLength(0)
  expect(readActiveTimer()).toBeNull()
})

it('deleteRecord 删除指定记录并持久化，不存在返回 false', () => {
  const store = createFocusStore(); store.hydrate()
  const a = { id: 'rec00001', todoId: 't1', title: 'A', startAt: 0, endAt: 60000, durationSec: 60 }
  const b = { id: 'rec00002', todoId: 't2', title: 'B', startAt: 0, endAt: 120000, durationSec: 60 }
  writeFocusRecords([a, b])
  store.hydrate()
  expect(store.deleteRecord('missing')).toBe(false)
  expect(store.deleteRecord('rec00001')).toBe(true)
  expect(store.getState().focusRecords).toEqual([b])
  expect(readFocusRecords()).toEqual([b])
})

it('addRecords 追加记录并持久化，写入失败返回 false 但内存仍追加', () => {
  const store = createFocusStore(); store.hydrate()
  const record = { id: 'ab12cd34', todoId: 'ef56gh78', title: '算法', startAt: 0, endAt: 60000, durationSec: 60 }
  expect(store.addRecords([record])).toBe(true)
  expect(store.getState().focusRecords).toEqual([record])
  expect(readFocusRecords()).toEqual([record])
  expect(store.addRecords([])).toBe(true)
  expect(store.getState().focusRecords).toHaveLength(1)
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  expect(store.addRecords([{ ...record, id: 'ef56gh78' }])).toBe(false)
  expect(store.getState().focusRecords).toHaveLength(2)
  spy.mockRestore()
})

it('clearAll 清空内存与三个 key', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000)
  const id = store.getState().todos[0].id
  store.startTimer(id, 2000)
  expect(store.clearAll()).toBe(true)
  expect(store.getState()).toMatchObject({ todos: [], activeTimer: null, focusRecords: [] })
  expect(localStorage.getItem(STORAGE_KEYS.todos)).toBeNull()
  expect(localStorage.getItem(STORAGE_KEYS.activeTimer)).toBeNull()
  expect(localStorage.getItem(STORAGE_KEYS.focusRecords)).toBeNull()
})
