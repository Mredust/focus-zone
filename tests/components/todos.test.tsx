import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { ToastProvider, ToastViewport } from '@/components/ui/Toast'
import { TodosView } from '@/components/todos/TodosView'
import { focusStore } from '@/lib/store'

function renderView() {
  return render(<ToastProvider><TodosView /><ToastViewport /></ToastProvider>)
}
beforeEach(() => { localStorage.clear(); focusStore.clearAll() })

it('空状态展示 PRD 文案与新建按钮', () => {
  renderView()
  expect(screen.getByText('当前没有待办，点击右上角 + 创建一个吧')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '新建待办' })).toBeInTheDocument()
})

it('新增待办：空标题报错，合法标题保存并出现在列表与 localStorage', () => {
  renderView()
  fireEvent.click(screen.getByRole('button', { name: '新建待办' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
  expect(within(dialog).getByRole('alert')).toHaveTextContent('请输入待办标题')
  fireEvent.change(within(dialog).getByLabelText('标题'), { target: { value: '整理周报' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /整理周报/ })).toBeInTheDocument()
  expect(JSON.parse(localStorage.getItem('fz_todos') ?? '[]')).toHaveLength(1)
})

it('点击待办行编辑标题，超 50 字报错', () => {
  focusStore.addTodo('旧标题', 1000)
  renderView()
  fireEvent.click(screen.getByRole('button', { name: /旧标题/ }))
  const dialog = screen.getByRole('dialog')
  const input = within(dialog).getByLabelText('标题')
  expect(input).toHaveValue('旧标题')
  fireEvent.change(input, { target: { value: '字'.repeat(51) } })
  fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
  expect(within(dialog).getByRole('alert')).toHaveTextContent('标题不超过 50 字')
  fireEvent.change(input, { target: { value: '新标题' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
  expect(screen.getByRole('button', { name: /新标题/ })).toBeInTheDocument()
})

it('完成与删除：删除需二次确认，取消保留', () => {
  focusStore.addTodo('任务A', 1000)
  focusStore.addTodo('任务B', 1001)
  renderView()
  // 完成
  fireEvent.click(screen.getAllByRole('button', { name: '更多操作' })[0])
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '完成' }))
  expect(screen.queryByRole('button', { name: /任务B/ })).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('已完成')
  // 删除取消
  fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '删除' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '取消' }))
  expect(screen.getByRole('button', { name: /任务A/ })).toBeInTheDocument()
  // 删除确认
  fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '删除' }))
  const confirm = screen.getByRole('dialog')
  expect(within(confirm).getByText('删除这条待办？')).toBeInTheDocument()
  fireEvent.click(within(confirm).getByRole('button', { name: '删除' }))
  expect(screen.queryByRole('button', { name: /任务A/ })).not.toBeInTheDocument()
})

it('计时互斥：本人显示计时中，他人 aria-disabled 且点击提示', () => {
  focusStore.addTodo('任务A', 1000)
  focusStore.addTodo('任务B', 1001)
  const todos = focusStore.getState().todos
  focusStore.startTimer(todos[0].id, 2000)
  renderView()
  expect(screen.getByRole('button', { name: '计时中' })).toBeDisabled()
  const other = screen.getByRole('button', { name: '开始专注' })
  expect(other).toHaveAttribute('aria-disabled', 'true')
  fireEvent.click(other)
  expect(screen.getByRole('status')).toHaveTextContent('当前有待办正在计时，请先结束')
  expect(focusStore.getState().activeTimer?.todoId).toBe(todos[0].id)
})
