import { describe, it, expect, beforeEach, vi } from 'vitest'

vi.mock('@/lib/db', () => ({
  readCloudState: vi.fn(),
  writeCloudState: vi.fn(),
}))

import { GET, PUT } from '@/app/api/storage/route'
import { readCloudState, writeCloudState } from '@/lib/db'
import type { BackupData } from '@/lib/backup'

const data: BackupData = {
  todos: [{ id: 'ab12cd34', title: '算法', createdAt: 1000, completed: false }],
  focusRecords: [
    { id: 'ef56gh78', todoId: 'ab12cd34', title: '算法', startAt: 0, endAt: 60000, durationSec: 60 },
  ],
  activeTimer: null,
}

function putRequest(body: string) {
  return new Request('http://localhost/api/storage/', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
}

beforeEach(() => {
  vi.mocked(readCloudState).mockReset()
  vi.mocked(writeCloudState).mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('/api/storage 路由', () => {
  it('GET 返回云端数据', async () => {
    vi.mocked(readCloudState).mockResolvedValue(data)
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(data)
  })

  it('GET 读取失败返回 500', async () => {
    vi.mocked(readCloudState).mockRejectedValue(new Error('db down'))
    const res = await GET()
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: '读取云端数据失败' })
  })

  it('PUT 校验通过后写入云端并返回 ok', async () => {
    vi.mocked(writeCloudState).mockResolvedValue(undefined)
    const res = await PUT(putRequest(JSON.stringify(data)))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(writeCloudState).toHaveBeenCalledWith(data)
  })

  it('PUT 非 JSON 或结构非法返回 400 且不写库', async () => {
    const badJson = await PUT(putRequest('not-json'))
    expect(badJson.status).toBe(400)
    const badShape = await PUT(putRequest(JSON.stringify({ todos: 'x', focusRecords: [] })))
    expect(badShape.status).toBe(400)
    expect(await badShape.json()).toEqual({ error: '备份数据格式无效' })
    expect(writeCloudState).not.toHaveBeenCalled()
  })

  it('PUT 写入失败返回 500', async () => {
    vi.mocked(writeCloudState).mockRejectedValue(new Error('db down'))
    const res = await PUT(putRequest(JSON.stringify(data)))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: '保存云端数据失败' })
  })
})
