import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ToastProvider, ToastViewport } from '@/components/ui/Toast'
import { FocusView } from '@/components/focus/FocusView'
import { TimerBar } from '@/components/shell/TimerBar'
import { focusStore } from '@/lib/store'
import type { BackupData } from '@/lib/backup'

const routerMock = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => routerMock, usePathname: () => '/focus/' }))

let currentRemote: BackupData

function stubRemoteFetch() {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') return { ok: true, json: async () => ({ ok: true }) }
    return { ok: true, json: async () => currentRemote }
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  localStorage.clear()
  focusStore.clearAll()
  routerMock.replace.mockClear()
  currentRemote = { todos: [], focusRecords: [], activeTimer: null }
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function startLocalTimer() {
  focusStore.addTodo('整理周报', 1000)
  const id = focusStore.getState().todos[0].id
  focusStore.startTimer(id)
  const timer = focusStore.getState().activeTimer!
  return { id, timer, todos: focusStore.getState().todos }
}

function phoneSettledState(id: string, todos: BackupData['todos']): BackupData {
  return {
    todos,
    focusRecords: [
      { id: 'rec00001', todoId: id, title: '整理周报', startAt: 1000, endAt: 601000, durationSec: 600 },
    ],
    activeTimer: null,
  }
}

it('专注页：手机端已结束计时后，电脑端结算静默关闭且不提示、不重复累加', async () => {
  stubRemoteFetch()
  const { id, timer, todos } = startLocalTimer()
  currentRemote = { todos, focusRecords: [], activeTimer: timer }
  await focusStore.syncFromRemote()
  expect(focusStore.isRemoteEnabled()).toBe(true)

  const phone = phoneSettledState(id, todos)
  currentRemote = phone
  render(
    <ToastProvider>
      <FocusView />
      <ToastViewport />
    </ToastProvider>,
  )
  fireEvent.click(screen.getByRole('button', { name: '结束并保存' }))

  await waitFor(() => expect(focusStore.getState().activeTimer).toBeNull())
  expect(focusStore.getState().focusRecords).toEqual(phone.focusRecords)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(routerMock.replace).toHaveBeenCalledWith('/todos')
})

it('计时条：手机端已结束计时后，电脑端结算静默关闭且不提示、不重复累加', async () => {
  stubRemoteFetch()
  const { id, timer, todos } = startLocalTimer()
  currentRemote = { todos, focusRecords: [], activeTimer: timer }
  await focusStore.syncFromRemote()

  const phone = phoneSettledState(id, todos)
  currentRemote = phone
  render(
    <ToastProvider>
      <TimerBar />
      <ToastViewport />
    </ToastProvider>,
  )
  fireEvent.click(screen.getByRole('button', { name: '结束并保存' }))

  await waitFor(() => expect(focusStore.getState().activeTimer).toBeNull())
  expect(focusStore.getState().focusRecords).toEqual(phone.focusRecords)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(screen.queryByRole('timer')).not.toBeInTheDocument()
})
