import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import React from 'react'

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

import { StatsView } from '@/components/stats/StatsView'
import { focusStore } from '@/lib/store'
import { writeFocusRecords } from '@/lib/storage'
import type { FocusRecord } from '@/lib/types'

const rec = (title: string, durationSec: number, endAt: number): FocusRecord => ({
  id: `${title}-${endAt}`, todoId: title, title, startAt: endAt - durationSec * 1000, endAt, durationSec,
})
function seed(records: FocusRecord[]) {
  writeFocusRecords(records)
  focusStore.hydrate()
}
beforeEach(() => { localStorage.clear(); focusStore.clearAll(); vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 23, 12, 0, 0)) })
afterEach(() => { vi.useRealTimers() })

it('无记录时显示 0 分与空状态引导', () => {
  render(<StatsView />)
  const total = screen.getByRole('region', { name: '累计专注' })
  expect(within(total).getByTestId('total-count')).toHaveTextContent('0')
  expect(within(total).getByTestId('total-duration')).toHaveTextContent('0分')
  expect(within(total).getByTestId('total-avg')).toHaveTextContent('0分')
  const today = screen.getByRole('region', { name: '今日专注' })
  expect(within(today).getByTestId('today-count')).toHaveTextContent('0')
  expect(within(today).getByTestId('today-duration')).toHaveTextContent('0分')
  expect(screen.getByText('暂无专注记录')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '去待办开始专注' })).toHaveAttribute('href', '/todos')
})

it('累计/今日卡片按口径计算：次数、时长、日均时长', () => {
  const todayMorning = new Date(2026, 11, 23, 10, 0).getTime()
  const yesterday = new Date(2026, 11, 22, 10, 0).getTime()
  seed([
    rec('整理周报', 3600, todayMorning),
    rec('阅读', 1800, todayMorning),
    rec('整理周报', 1800, yesterday),
  ])
  render(<StatsView />)
  const total = screen.getByRole('region', { name: '累计专注' })
  const today = screen.getByRole('region', { name: '今日专注' })
  expect(within(total).getByTestId('total-count')).toHaveTextContent('3')
  expect(within(total).getByTestId('total-duration')).toHaveTextContent('2小时0分')
  expect(within(total).getByTestId('total-avg')).toHaveTextContent('1小时0分')
  expect(within(today).getByTestId('today-count')).toHaveTextContent('2')
  expect(within(today).getByTestId('today-duration')).toHaveTextContent('1小时30分')
  const dist = screen.getByRole('region', { name: '专注时长分布' })
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('2小时0分')
  expect(within(dist).getByText('整理周报')).toBeInTheDocument()
  expect(within(dist).getByText('75%')).toBeInTheDocument()
  expect(within(dist).getByText('25%')).toBeInTheDocument()
  expect(within(dist).getByRole('img', { name: /整理周报 75%/ })).toBeInTheDocument()
})

it('超过 5 个分组时图例出现「其他」且百分比合计 100', () => {
  const today = new Date(2026, 11, 23, 9, 0).getTime()
  seed(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((t, i) => rec(t, (7 - i) * 60, today + i)))
  render(<StatsView />)
  const dist = screen.getByRole('region', { name: '专注时长分布' })
  expect(within(dist).getByText('其他')).toBeInTheDocument()
  const percents = within(dist).getAllByTestId('legend-percent').map((el) => Number(el.textContent?.replace('%', '')))
  expect(percents).toHaveLength(6)
  expect(percents.reduce((a, b) => a + b, 0)).toBe(100)
})
