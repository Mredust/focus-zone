import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import React from 'react'

vi.mock('next/navigation', () => ({ usePathname: () => '/stats/' }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

import { TabBar } from '@/components/shell/TabBar'
import { ToastProvider, ToastViewport, useToast } from '@/components/ui/Toast'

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
