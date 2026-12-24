import { describe, it, expect } from 'vitest'
import { backupFileName, buildBackup, parseBackup } from '@/lib/backup'
import { isShortId } from '@/lib/id'

const sample = {
  app: 'FocusZone',
  schemaVersion: 1,
  exportedAt: '2026-12-24T08:30:00.000Z',
  data: {
    todos: [
      { id: '0915cdb0-b993-4fa7-8b56-397ad8c644d8', title: '算法', createdAt: 1798077343184, completed: false },
    ],
    focusRecords: [
      {
        id: '68f3756f-7220-4e1a-b36e-51db47ec424c',
        todoId: '0915cdb0-b993-4fa7-8b56-397ad8c644d8',
        title: '算法',
        startAt: 1798077354127,
        endAt: 1798077356127,
        durationSec: 2,
      },
    ],
    activeTimer: null,
  },
}

describe('buildBackup', () => {
  it('生成符合格式的备份对象', () => {
    const now = new Date('2026-12-24T08:30:00.000Z').getTime()
    const backup = buildBackup(
      {
        todos: [{ id: 'ab12cd34', title: '算法', createdAt: 1, completed: false }],
        focusRecords: [],
        activeTimer: null,
      },
      now,
    )
    expect(backup).toEqual({
      app: 'FocusZone',
      schemaVersion: 1,
      exportedAt: '2026-12-24T08:30:00.000Z',
      data: {
        todos: [{ id: 'ab12cd34', title: '算法', createdAt: 1, completed: false }],
        focusRecords: [],
        activeTimer: null,
      },
    })
  })

  it('backupFileName 使用本地日期', () => {
    expect(backupFileName(new Date(2026, 11, 24, 9, 0).getTime())).toBe('focuszone-backup-2026-12-24.json')
    expect(backupFileName(new Date(2026, 0, 5, 9, 0).getTime())).toBe('focuszone-backup-2026-01-05.json')
  })
})

describe('parseBackup', () => {
  it('解析示例备份，并把非 8 位 id 规范化为 8 位且保持引用一致', () => {
    const result = parseBackup(JSON.stringify(sample))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const [todo] = result.data.todos
    const [record] = result.data.focusRecords
    expect(isShortId(todo.id)).toBe(true)
    expect(isShortId(record.id)).toBe(true)
    expect(isShortId(record.todoId)).toBe(true)
    expect(record.todoId).toBe(todo.id)
    expect(todo.title).toBe('算法')
    expect(record.durationSec).toBe(2)
    expect(result.data.activeTimer).toBeNull()
  })

  it('保留合法的 8 位 id，并重映射 activeTimer 的 todoId', () => {
    const backup = {
      app: 'FocusZone',
      schemaVersion: 1,
      exportedAt: '2026-12-24T08:30:00.000Z',
      data: {
        todos: [{ id: 'ab12cd34', title: '阅读', createdAt: 1, completed: false }],
        focusRecords: [
          { id: 'ef56gh78', todoId: 'legacy-uuid', title: '阅读', startAt: 0, endAt: 60000, durationSec: 60 },
        ],
        activeTimer: { todoId: 'legacy-uuid', title: '阅读', startAt: 1000, accumulatedSec: 0, running: true },
      },
    }
    const result = parseBackup(JSON.stringify(backup))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.todos[0].id).toBe('ab12cd34')
    expect(result.data.focusRecords[0].id).toBe('ef56gh78')
    const mapped = result.data.focusRecords[0].todoId
    expect(isShortId(mapped)).toBe(true)
    expect(mapped).not.toBe('legacy-uuid')
    expect(result.data.activeTimer?.todoId).toBe(mapped)
  })

  it('对各类非法输入返回错误而非抛出异常', () => {
    expect(parseBackup('not json')).toEqual({ ok: false, error: '文件不是有效的 JSON' })
    expect(parseBackup(JSON.stringify({ ...sample, app: 'Other' }))).toEqual({
      ok: false,
      error: '不是 FocusZone 备份文件',
    })
    expect(parseBackup(JSON.stringify({ ...sample, schemaVersion: 2 }))).toEqual({
      ok: false,
      error: '不支持的备份版本：2',
    })
    expect(parseBackup(JSON.stringify({ ...sample, data: { todos: 'x', focusRecords: [] } }))).toEqual({
      ok: false,
      error: '备份数据格式无效',
    })
    expect(
      parseBackup(
        JSON.stringify({
          ...sample,
          data: { ...sample.data, focusRecords: [{ id: 'bad' }] },
        }),
      ),
    ).toEqual({ ok: false, error: '备份数据格式无效' })
    expect(
      parseBackup(
        JSON.stringify({
          ...sample,
          data: { ...sample.data, activeTimer: { todoId: 't1' } },
        }),
      ),
    ).toEqual({ ok: false, error: '备份数据格式无效' })
  })
})
