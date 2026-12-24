import { describe, it, expect } from 'vitest'
import { buildManualRecords, dayOffsetFromToday, manualRecordEndAt } from '@/lib/manual'
import { isShortId } from '@/lib/id'

const todos = [
  { id: 'ab12cd34', title: '算法', createdAt: 1, completed: false },
  { id: 'ef56gh78', title: '学习', createdAt: 2, completed: true },
]

describe('manualRecordEndAt', () => {
  const now = new Date(2026, 11, 23, 9, 30, 0).getTime()

  it('过去的日期落在当天中午 12 点', () => {
    expect(manualRecordEndAt('2026-12-22', now)).toBe(new Date(2026, 11, 22, 12, 0, 0, 0).getTime())
  })

  it('今天取当前时间，避免出现未来时间戳', () => {
    expect(manualRecordEndAt('2026-12-23', now)).toBe(now)
  })

  it('非法或不存在的日期返回 null', () => {
    expect(manualRecordEndAt('2026-02-30', now)).toBeNull()
    expect(manualRecordEndAt('', now)).toBeNull()
    expect(manualRecordEndAt('2026/12/22', now)).toBeNull()
    expect(manualRecordEndAt('abc', now)).toBeNull()
  })
})

describe('dayOffsetFromToday', () => {
  const now = new Date(2026, 11, 23, 9, 30, 0).getTime()

  it('计算目标日期相对今天的天数偏移', () => {
    expect(dayOffsetFromToday('2026-12-23', now)).toBe(0)
    expect(dayOffsetFromToday('2026-12-22', now)).toBe(-1)
    expect(dayOffsetFromToday('2026-12-25', now)).toBe(2)
    expect(dayOffsetFromToday('2026-11-30', now)).toBe(-23)
  })

  it('非法日期返回 null', () => {
    expect(dayOffsetFromToday('2026-02-30', now)).toBeNull()
    expect(dayOffsetFromToday('', now)).toBeNull()
  })
})

describe('buildManualRecords', () => {
  const now = new Date(2026, 11, 23, 9, 30, 0).getTime()

  it('按待办生成指定日期的专注记录', () => {
    const records = buildManualRecords(
      todos,
      [
        { todoId: 'ab12cd34', minutes: 90 },
        { todoId: 'ef56gh78', minutes: 30 },
      ],
      '2026-12-22',
      now,
    )
    expect(records).toHaveLength(2)
    const endAt = new Date(2026, 11, 22, 12, 0, 0, 0).getTime()
    expect(records[0]).toMatchObject({
      todoId: 'ab12cd34',
      title: '算法',
      durationSec: 5400,
      endAt,
      startAt: endAt - 5400 * 1000,
    })
    expect(records[1]).toMatchObject({
      todoId: 'ef56gh78',
      title: '学习',
      durationSec: 1800,
      endAt,
      startAt: endAt - 1800 * 1000,
    })
    expect(records.every((r) => isShortId(r.id))).toBe(true)
    expect(new Set(records.map((r) => r.id)).size).toBe(2)
  })

  it('跳过非法时长与不存在的待办，日期非法返回空数组', () => {
    expect(
      buildManualRecords(
        todos,
        [
          { todoId: 'ab12cd34', minutes: 0 },
          { todoId: 'ab12cd34', minutes: -5 },
          { todoId: 'ab12cd34', minutes: Number.NaN },
          { todoId: 'missing', minutes: 20 },
        ],
        '2026-12-22',
        now,
      ),
    ).toEqual([])
    expect(buildManualRecords(todos, [{ todoId: 'ab12cd34', minutes: 10 }], '2026-02-30', now)).toEqual([])
  })

  it('单条时长最多按 24 小时计', () => {
    const [record] = buildManualRecords(todos, [{ todoId: 'ab12cd34', minutes: 5000 }], '2026-12-22', now)
    expect(record.durationSec).toBe(24 * 3600)
  })
})
