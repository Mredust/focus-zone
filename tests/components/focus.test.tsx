import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { ToastProvider, ToastViewport } from '@/components/ui/Toast'
import { FocusView } from '@/components/focus/FocusView'
import { focusStore } from '@/lib/store'

const routerMock = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => routerMock, usePathname: () => '/focus/' }))

function renderView() {
  return render(<ToastProvider><FocusView /><ToastViewport /></ToastProvider>)
}
beforeEach(() => {
  localStorage.clear(); focusStore.clearAll()
  routerMock.push.mockClear(); routerMock.replace.mockClear()
  vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 23, 10, 0, 0))
})
afterEach(() => { vi.useRealTimers() })

function startTodo(title = '整理周报') {
  focusStore.addTodo(title, Date.now() - 1000)
  const id = focusStore.getState().todos[0].id
  focusStore.startTimer(id)
  return id
}

it('无活跃计时时重定向回待办页', () => {
  renderView()
  expect(routerMock.replace).toHaveBeenCalledWith('/todos')
})

it('展示计时与状态：暂停后图标按钮变为继续，再继续后恢复计时', () => {
  startTodo()
  renderView()
  expect(screen.getByText('整理周报')).toBeInTheDocument()
  expect(screen.getByText('整理周报')).toHaveClass('text-[26px]', 'font-semibold')
  expect(screen.getByText('进行中')).toBeInTheDocument()
  expect(screen.getByRole('timer')).toHaveTextContent('00:00:00')
  act(() => { vi.advanceTimersByTime(5_000) })
  expect(screen.getByRole('timer')).toHaveTextContent('00:00:05')
  fireEvent.click(screen.getByRole('button', { name: '暂停' }))
  expect(focusStore.getState().activeTimer).toMatchObject({ running: false, accumulatedSec: 5 })
  expect(screen.getByText('已暂停')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '继续' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '暂停' })).not.toBeInTheDocument()
  act(() => { vi.advanceTimersByTime(5_000) })
  expect(screen.getByRole('timer')).toHaveTextContent('00:00:05')
  fireEvent.click(screen.getByRole('button', { name: '继续' }))
  expect(screen.getByRole('button', { name: '暂停' })).toBeInTheDocument()
  act(() => { vi.advanceTimersByTime(5_000) })
  expect(screen.getByRole('timer')).toHaveTextContent('00:00:10')
})

it('点击终止保存记录并提示，随后重定向回待办页', () => {
  const id = startTodo()
  renderView()
  act(() => { vi.advanceTimersByTime(65_000) })
  fireEvent.click(screen.getByRole('button', { name: '结束并保存' }))
  expect(focusStore.getState().activeTimer).toBeNull()
  expect(focusStore.getState().focusRecords[0]).toMatchObject({ todoId: id, durationSec: 65 })
  expect(screen.getByRole('status')).toHaveTextContent('已保存专注记录')
  expect(routerMock.replace).toHaveBeenCalledWith('/todos')
})

it('专注不足 1 分钟终止不保存记录并提示', () => {
  startTodo()
  renderView()
  act(() => { vi.advanceTimersByTime(30_000) })
  fireEvent.click(screen.getByRole('button', { name: '结束并保存' }))
  expect(focusStore.getState().focusRecords).toHaveLength(0)
  expect(screen.getByRole('status')).toHaveTextContent('专注时长不足 1 分钟，未保存')
})
