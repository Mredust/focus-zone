import { describe, it, expect, afterEach, vi } from 'vitest'
import { createFocusStore } from '@/lib/store'
import { readTodos, readFocusRecords, readActiveTimer } from '@/lib/storage'
import type { BackupData } from '@/lib/backup'

const remoteData: BackupData = {
  todos: [{ id: 'ab12cd34', title: '云端待办', createdAt: 2000, completed: false }],
  focusRecords: [
    {
      id: 'ef56gh78',
      todoId: 'ab12cd34',
      title: '云端待办',
      startAt: 1000,
      endAt: 61000,
      durationSec: 60,
    },
  ],
  activeTimer: null,
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('store 云端同步', () => {
  it('未触发同步前不发起任何网络请求', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const store = createFocusStore()
    store.hydrate()
    store.addTodo('本地待办', 1000)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('syncFromRemote 用云端数据覆盖本地并写入 localStorage，后续变更推送到云端', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => remoteData })
      .mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    const store = createFocusStore()
    store.hydrate()
    store.addTodo('本地旧数据', 1000)

    expect(await store.syncFromRemote()).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/storage/')
    expect(store.getState()).toMatchObject({ hydrated: true, ...remoteData })
    expect(readTodos()).toEqual(remoteData.todos)
    expect(readFocusRecords()).toEqual(remoteData.focusRecords)
    expect(readActiveTimer()).toBeNull()

    store.addTodo('新增待办', 5000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const [url, init] = fetchMock.mock.calls[1]
    expect(url).toBe('/api/storage/')
    expect(init.method).toBe('PUT')
    const payload = JSON.parse(init.body)
    expect(payload.todos.some((t: { title: string }) => t.title === '新增待办')).toBe(true)
    expect(payload.focusRecords).toEqual(remoteData.focusRecords)
    expect(payload.activeTimer).toBeNull()
  })

  it('云端为空而本地有数据时把本地快照上传云端', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ todos: [], focusRecords: [], activeTimer: null }),
      })
      .mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    const store = createFocusStore()
    store.hydrate()
    store.addTodo('本地待办', 1000)

    expect(await store.syncFromRemote()).toBe(true)
    await Promise.resolve()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT')
    const payload = JSON.parse(fetchMock.mock.calls[1][1].body)
    expect(payload.todos).toHaveLength(1)
    expect(payload.todos[0].title).toBe('本地待办')
    expect(store.getState().todos[0].title).toBe('本地待办')
  })

  it('云端不可用时保持本地模式，后续操作不发起推送', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('offline'))
    vi.stubGlobal('fetch', fetchMock)
    const store = createFocusStore()
    store.hydrate()
    store.addTodo('本地A', 1000)

    expect(await store.syncFromRemote()).toBe(false)
    store.addTodo('本地B', 2000)
    const puts = fetchMock.mock.calls.filter(
      (call: unknown[]) => (call[1] as RequestInit | undefined)?.method === 'PUT',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(puts).toHaveLength(0)
    expect(store.getState().todos.map((t) => t.title)).toEqual(['本地B', '本地A'])
  })
})
