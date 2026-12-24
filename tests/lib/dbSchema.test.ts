import { describe, it, expect } from 'vitest'
import { SCHEMA_SQL } from '@/lib/db'

describe('数据库表结构', () => {
  it('所有表均以 fz_ 为前缀且命名完整', () => {
    const tables = [...SCHEMA_SQL.matchAll(/CREATE TABLE IF NOT EXISTS\s+(\w+)/gi)].map((m) => m[1])
    expect(tables).toEqual(['fz_todos', 'fz_focus_records', 'fz_active_timer'])
    expect(tables.every((t) => t.startsWith('fz_'))).toBe(true)
  })
})
