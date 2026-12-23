import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import { ToastProvider, ToastViewport } from '@/components/ui/Toast'
import { TodosView } from '@/components/todos/TodosView'
import { focusStore } from '@/lib/store'

const routerMock = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => routerMock }))

function renderView() {
  return render(<ToastProvider><TodosView /><ToastViewport /></ToastProvider>)
}
beforeEach(() => { localStorage.clear(); focusStore.clearAll(); routerMock.push.mockClear(); routerMock.replace.mockClear() })

it('空状态展示 PRD 文案与新建按钮', () => {
  renderView()
  expect(screen.getByText('当前没有待办，点击右上角 + 创建一个吧')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '新建待办' })).toBeInTheDocument()
})

it('新增/编辑弹层水平垂直居中显示', () => {
  renderView()
  fireEvent.click(screen.getByRole('button', { name: '新建待办' }))
  const dialog = screen.getByRole('dialog')
  expect(dialog.parentElement).toHaveClass('items-center', 'justify-center')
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

it('开始专注成功后跳转到专注页', () => {
  focusStore.addTodo('任务A', 1000)
  renderView()
  fireEvent.click(screen.getByRole('button', { name: '开始专注' }))
  expect(focusStore.getState().activeTimer).not.toBeNull()
  expect(routerMock.push).toHaveBeenCalledWith('/focus')
})

it('写入失败时提示存储错误并关闭弹层，不重复新增', () => {
  renderView()
  fireEvent.click(screen.getByRole('button', { name: '新建待办' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('标题'), { target: { value: '写周报' } })
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('保存失败：本地存储不可用')
  expect(focusStore.getState().todos).toHaveLength(1)
  expect(screen.getByRole('button', { name: /写周报/ })).toBeInTheDocument()
  spy.mockRestore()
})

it('长按行内容 500ms 打开操作菜单，且不触发编辑', () => {
  vi.useFakeTimers()
  focusStore.addTodo('长按任务', 1000)
  renderView()
  const row = screen.getByRole('button', { name: /长按任务/ })
  fireEvent.pointerDown(row, { clientX: 200, clientY: 100 })
  act(() => { vi.advanceTimersByTime(500) })
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '保存' })).not.toBeInTheDocument()
  fireEvent.pointerUp(row, { clientX: 200, clientY: 100 })
  vi.useRealTimers()
})

it('左滑露出操作区并可点击删除进入确认', () => {
  focusStore.addTodo('滑动任务', 1000)
  renderView()
  const row = screen.getByRole('button', { name: /滑动任务/ })
  fireEvent.pointerDown(row, { clientX: 220, clientY: 100 })
  fireEvent.pointerMove(row, { clientX: 150, clientY: 102 })
  fireEvent.pointerUp(row, { clientX: 150, clientY: 102 })
  expect(screen.getByTestId('todo-row-foreground')).toHaveStyle({ transform: 'translateX(-144px)' })
  fireEvent.click(screen.getByRole('button', { name: '删除' }))
  expect(screen.getByRole('dialog')).toHaveTextContent('删除这条待办？')
})
