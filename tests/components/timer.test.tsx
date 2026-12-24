import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { ToastProvider, ToastViewport } from '@/components/ui/Toast'
import { TimerBar } from '@/components/shell/TimerBar'
import { focusStore } from '@/lib/store'

function renderBar() {
  return render(<ToastProvider><TimerBar /><ToastViewport /></ToastProvider>)
}
beforeEach(() => { localStorage.clear(); focusStore.clearAll(); vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 23, 10, 0, 0)) })
afterEach(() => { vi.useRealTimers() })

function startTodo(title = '整理周报') {
  focusStore.addTodo(title, Date.now() - 1000)
  const id = focusStore.getState().todos[0].id
  focusStore.startTimer(id)
  return id
}

it('运行中每 500ms 按墙钟刷新，显示标题与 HH:MM:SS', () => {
  startTodo()
  renderBar()
  expect(screen.getByRole('timer')).toHaveTextContent('00:00:00')
  expect(screen.getByText('整理周报')).toBeInTheDocument()
  act(() => { vi.advanceTimersByTime(65_000) })
  expect(screen.getByRole('timer')).toHaveTextContent('00:01:05')
})

it('暂停后计时冻结，继续后从当前时刻续算', () => {
  startTodo()
  renderBar()
  act(() => { vi.advanceTimersByTime(10_000) })
  fireEvent.click(screen.getByRole('button', { name: '暂停' }))
  expect(focusStore.getState().activeTimer).toMatchObject({ running: false, accumulatedSec: 10 })
  expect(screen.getByText('已暂停')).toBeInTheDocument()
  act(() => { vi.advanceTimersByTime(30_000) })
  expect(screen.getByRole('timer')).toHaveTextContent('00:00:10')
  fireEvent.click(screen.getByRole('button', { name: '继续' }))
  act(() => { vi.advanceTimersByTime(5_000) })
  expect(screen.getByRole('timer')).toHaveTextContent('00:00:15')
})

it('结束并保存生成记录并移除计时条', () => {
  const id = startTodo()
  renderBar()
  act(() => { vi.advanceTimersByTime(65_000) })
  fireEvent.click(screen.getByRole('button', { name: '结束并保存' }))
  expect(focusStore.getState().activeTimer).toBeNull()
  expect(focusStore.getState().focusRecords[0]).toMatchObject({ todoId: id, durationSec: 65 })
  expect(screen.getByRole('status')).toHaveTextContent('已保存专注记录')
  expect(screen.queryByRole('timer')).not.toBeInTheDocument()
})

it('专注不足 1 分钟结束不保存记录并提示', () => {
  startTodo()
  renderBar()
  act(() => { vi.advanceTimersByTime(30_000) })
  fireEvent.click(screen.getByRole('button', { name: '结束并保存' }))
  expect(focusStore.getState().focusRecords).toHaveLength(0)
  expect(screen.getByRole('status')).toHaveTextContent('专注时长不足 1 分钟，未保存')
})

it('刷新恢复：从持久化的运行中计时续算', () => {
  const t0 = Date.now()
  localStorage.setItem('fz_active_timer', JSON.stringify({ todoId: 't1', title: '整理周报', startAt: t0 - 120_000, accumulatedSec: 0, running: true }))
  focusStore.hydrate()
  renderBar()
  expect(screen.getByRole('timer')).toHaveTextContent('00:02:00')
})
