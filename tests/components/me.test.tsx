import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react'
import { ToastProvider, ToastViewport } from '@/components/ui/Toast'
import { MeView } from '@/components/me/MeView'
import { focusStore } from '@/lib/store'
import { writeFocusRecords, writeActiveTimer } from '@/lib/storage'
import { isShortId } from '@/lib/id'

const sampleBackup = {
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

it('数据概况标题不含“本地”，移除同步说明并在底部固定展示版本号', () => {
  renderView()
  expect(screen.getByText('数据概况')).toBeInTheDocument()
  expect(screen.queryByText('本地数据概况')).not.toBeInTheDocument()
  expect(screen.queryByText(/数据仅保存在本设备浏览器/)).not.toBeInTheDocument()
  expect(screen.queryByText('关于 FocusZone')).not.toBeInTheDocument()
  const version = screen.getByTestId('app-version')
  expect(version).toHaveTextContent('FocusZone v1.0.0')
  expect(version).toHaveClass('fixed')
})

it('数据备份：导出数据生成 JSON 备份文件并提示成功', async () => {
  focusStore.addTodo('算法', 1000)
  const [todo] = focusStore.getState().todos
  focusStore.startTimer(todo.id, 2000)
  focusStore.finishTimer(62_000)
  renderView()
  const createObjectURL = vi.fn((_blob: Blob) => 'blob:mock')
  const revokeObjectURL = vi.fn((_url: string) => {})
  const originalCreate = URL.createObjectURL
  const originalRevoke = URL.revokeObjectURL
  URL.createObjectURL = createObjectURL
  URL.revokeObjectURL = revokeObjectURL
  const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  try {
    fireEvent.click(screen.getByRole('button', { name: '导出数据' }))
    expect(screen.getByRole('status')).toHaveTextContent('已导出数据备份')
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    const blob = createObjectURL.mock.calls[0][0] as Blob
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(blob)
    })
    const parsed = JSON.parse(text)
    expect(parsed.app).toBe('FocusZone')
    expect(parsed.schemaVersion).toBe(1)
    expect(typeof parsed.exportedAt).toBe('string')
    expect(parsed.data.todos).toHaveLength(1)
    expect(parsed.data.todos[0].title).toBe('算法')
    expect(isShortId(parsed.data.todos[0].id)).toBe(true)
    expect(parsed.data.focusRecords).toHaveLength(1)
    expect(parsed.data.focusRecords[0].todoId).toBe(parsed.data.todos[0].id)
    expect(parsed.data.activeTimer).toBeNull()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock')
    expect(clickSpy).toHaveBeenCalled()
  } finally {
    clickSpy.mockRestore()
    URL.createObjectURL = originalCreate
    URL.revokeObjectURL = originalRevoke
  }
})

it('数据导入：备份不合法时提示错误且不改动现有数据', async () => {
  focusStore.addTodo('原有待办', 1000)
  renderView()
  const input = screen.getByLabelText('选择备份文件')
  const badFile = new File([JSON.stringify({ app: 'Other' })], 'bad.json', { type: 'application/json' })
  fireEvent.change(input, { target: { files: [badFile] } })
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('导入失败：不是 FocusZone 备份文件'))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(focusStore.getState().todos[0].title).toBe('原有待办')
})

it('APK 原生壳：导出数据改为展示可复制的 JSON', async () => {
  ;(window as unknown as { Capacitor?: { isNativePlatform: () => boolean } }).Capacitor = {
    isNativePlatform: () => true,
  }
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  try {
    focusStore.addTodo('算法', 1000)
    renderView()
    fireEvent.click(screen.getByRole('button', { name: '导出数据' }))
    const dialog = await screen.findByRole('dialog')
    const textarea = within(dialog).getByLabelText('备份 JSON 内容') as HTMLTextAreaElement
    const parsed = JSON.parse(textarea.value)
    expect(parsed.app).toBe('FocusZone')
    expect(parsed.schemaVersion).toBe(1)
    expect(parsed.data.todos[0].title).toBe('算法')
    fireEvent.click(within(dialog).getByRole('button', { name: '复制' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('已复制备份内容'))
    expect(writeText).toHaveBeenCalledWith(textarea.value)
  } finally {
    delete (window as unknown as { Capacitor?: unknown }).Capacitor
    delete (navigator as unknown as { clipboard?: unknown }).clipboard
  }
})

it('APK 原生壳：导入数据改为粘贴 JSON 并走二次确认', async () => {
  ;(window as unknown as { Capacitor?: { isNativePlatform: () => boolean } }).Capacitor = {
    isNativePlatform: () => true,
  }
  try {
    focusStore.addTodo('原有待办', 1000)
    renderView()
    fireEvent.click(screen.getByRole('button', { name: '导入数据' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('粘贴备份 JSON'), {
      target: { value: JSON.stringify(sampleBackup) },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: '解析并导入' }))
    const confirm = await screen.findByRole('dialog')
    expect(within(confirm).getByText('导入数据？')).toBeInTheDocument()
    fireEvent.click(within(confirm).getByRole('button', { name: '导入' }))
    expect(screen.getByRole('status')).toHaveTextContent('数据已导入')
    expect(focusStore.getState().todos[0].title).toBe('算法')
    expect(isShortId(focusStore.getState().todos[0].id)).toBe(true)
  } finally {
    delete (window as unknown as { Capacitor?: unknown }).Capacitor
  }
})

it('数据导入：需确认覆盖，取消保留原数据，确认后覆盖并将 id 规范为 8 位', async () => {
  focusStore.addTodo('原有待办', 1000)
  renderView()
  const input = screen.getByLabelText('选择备份文件')
  const file = new File([JSON.stringify(sampleBackup)], 'backup.json', { type: 'application/json' })
  fireEvent.change(input, { target: { files: [file] } })
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByText('导入数据？')).toBeInTheDocument()
  fireEvent.click(within(dialog).getByRole('button', { name: '取消' }))
  expect(focusStore.getState().todos[0].title).toBe('原有待办')
  fireEvent.change(input, { target: { files: [file] } })
  const dialog2 = await screen.findByRole('dialog')
  fireEvent.click(within(dialog2).getByRole('button', { name: '导入' }))
  expect(screen.getByRole('status')).toHaveTextContent('数据已导入')
  const state = focusStore.getState()
  expect(state.todos).toHaveLength(1)
  expect(state.todos[0].title).toBe('算法')
  expect(isShortId(state.todos[0].id)).toBe(true)
  expect(state.focusRecords).toHaveLength(1)
  expect(isShortId(state.focusRecords[0].id)).toBe(true)
  expect(state.focusRecords[0].todoId).toBe(state.todos[0].id)
  expect(state.activeTimer).toBeNull()
  expect(screen.getByTestId('todo-count')).toHaveTextContent('1 条')
  expect(screen.getByTestId('record-count')).toHaveTextContent('1 条')
})
