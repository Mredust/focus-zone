import { describe, it, expect } from 'vitest'
import { generateId, isShortId, ID_LENGTH } from '@/lib/id'

describe('generateId', () => {
  it('生成长度为 8 的短 id（小写字母与数字）', () => {
    expect(ID_LENGTH).toBe(8)
    for (let i = 0; i < 20; i++) {
      const id = generateId()
      expect(id).toHaveLength(8)
      expect(id).toMatch(/^[0-9a-z]{8}$/)
      expect(isShortId(id)).toBe(true)
    }
  })

  it('多次生成基本不重复', () => {
    const ids = new Set(Array.from({ length: 200 }, () => generateId()))
    expect(ids.size).toBe(200)
  })

  it('isShortId 仅接受 8 位小写字母数字', () => {
    expect(isShortId('ab12cd34')).toBe(true)
    expect(isShortId('ab12cd3')).toBe(false)
    expect(isShortId('ab12cd345')).toBe(false)
    expect(isShortId('AB12CD34')).toBe(false)
    expect(isShortId('ab12-cd3')).toBe(false)
  })
})
