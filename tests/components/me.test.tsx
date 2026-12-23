import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { ToastProvider, ToastViewport } from '@/components/ui/Toast'
import { MeView } from '@/components/me/MeView'
import { focusStore } from '@/lib/store'
import { writeFocusRecords, writeActiveTimer } from '@/lib/storage'

function renderView() {
  return render(<ToastProvider><MeView /><ToastViewport /></ToastProvider>)
}
beforeEach(() => { localStorage.clear(); focusStore.clearAll() })

it('数据概况只统计未完成待办与全部专注记录', () => {
  focusStore.addTodo('A', 1000); focusStore.addTodo('B', 1001)
  const [b] = focusStore.getState().todos
  focusStore.completeTodo(b.id, 1002)
  writeFocusRecords([{ id: 'r1', todoId: 't1', title: 'A', startAt: 0, endAt: 60000, durationSec: 60 }])
  focusStore.hydrate()
  renderView()
  expect(screen.getByTestId('todo-count')).toHaveTextContent('1 条')
  expect(screen.getByTestId('record-count')).toHaveTextContent('1 条')
})

it('清空数据需二次确认：取消保留，确认后清空并提示', () => {
  focusStore.addTodo('A', 1000)
  writeFocusRecords([{ id: 'r1', todoId: 't1', title: 'A', startAt: 0, endAt: 60000, durationSec: 60 }])
  writeActiveTimer({ todoId: 't1', title: 'A', startAt: 1000, accumulatedSec: 0, running: true })
  focusStore.hydrate()
  renderView()
  fireEvent.click(screen.getByRole('button', { name: '清空所有数据' }))
  let dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText('清空所有数据？')).toBeInTheDocument()
  fireEvent.click(within(dialog).getByRole('button', { name: '取消' }))
  expect(focusStore.getState().todos).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: '清空所有数据' }))
  dialog = screen.getByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name: '清空' }))
  expect(screen.getByRole('status')).toHaveTextContent('已清空所有数据')
  expect(screen.getByTestId('todo-count')).toHaveTextContent('0 条')
  expect(screen.getByTestId('record-count')).toHaveTextContent('0 条')
  expect(localStorage.getItem('fz_todos')).toBeNull()
  expect(localStorage.getItem('fz_active_timer')).toBeNull()
  expect(localStorage.getItem('fz_focus_records')).toBeNull()
})

it('关于区块展示版本与本地优先说明', () => {
  renderView()
  expect(screen.getByText('版本 1.0.0')).toBeInTheDocument()
  expect(screen.getByText('数据仅保存在本设备浏览器，不上传、不同步。')).toBeInTheDocument()
})
