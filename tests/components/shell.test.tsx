import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import React from 'react'

const nav = vi.hoisted(() => ({ pathname: '/stats/' }))
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: () => {}, replace: () => {} }),
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

import { TabBar } from '@/components/shell/TabBar'
import { ToastProvider, ToastViewport, useToast } from '@/components/ui/Toast'
import { TodosView } from '@/components/todos/TodosView'
import { StatsView } from '@/components/stats/StatsView'
import { AppShell } from '@/components/shell/AppShell'

it('TabBar 三项且当前路径高亮', () => {
  render(<TabBar />)
  const links = screen.getAllByRole('link')
  expect(links).toHaveLength(3)
  expect(screen.getByRole('link', { name: '统计数据' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: '待办' })).not.toHaveAttribute('aria-current')
})

it('Toast 显示后 3 秒自动消失', () => {
  vi.useFakeTimers()
  function Demo() {
    const { show } = useToast()
    return <button onClick={() => show('已保存专注记录')}>go</button>
  }
  render(<ToastProvider><Demo /><ToastViewport /></ToastProvider>)
  fireEvent.click(screen.getByRole('button', { name: 'go' }))
  expect(screen.getByRole('status')).toHaveTextContent('已保存专注记录')
  act(() => { vi.advanceTimersByTime(3000) })
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  vi.useRealTimers()
})

it('未 hydrate 时不渲染依赖当前日期的文案与空状态', () => {
  const { unmount } = render(<ToastProvider><TodosView /></ToastProvider>)
  expect(screen.queryByText(/周[日一二三四五六]/)).not.toBeInTheDocument()
  expect(screen.queryByText('当前没有待办，点击右上角 + 创建一个吧')).not.toBeInTheDocument()
  unmount()
  render(<ToastProvider><StatsView /></ToastProvider>)
  expect(screen.queryByText(/周[日一二三四五六]/)).not.toBeInTheDocument()
})

it('专注页隐藏 TabBar 与计时条', () => {
  nav.pathname = '/focus/'
  render(<ToastProvider><AppShell><div>focus page</div></AppShell></ToastProvider>)
  expect(screen.getByText('focus page')).toBeInTheDocument()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  expect(screen.queryByRole('timer')).not.toBeInTheDocument()
  nav.pathname = '/stats/'
})
