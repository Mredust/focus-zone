'use client'

import { useEffect } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { focusStore, useFocusState } from '@/lib/store'
import { ToastViewport } from '@/components/ui/Toast'
import { TabBar } from './TabBar'
import { TimerBar } from './TimerBar'

export function AppShell({ children }: { children: ReactNode }) {
  const { activeTimer } = useFocusState()
  const pathname = usePathname() ?? ''
  const isFocus = pathname === '/focus' || pathname === '/focus/'

  useEffect(() => {
    focusStore.hydrate()
    void focusStore.syncFromRemote()
  }, [])

  if (isFocus) {
    return (
      <div className="min-h-dvh bg-[#EDEAE1]">
        <div className="mx-auto min-h-dvh max-w-[430px] bg-paper">
          <main className="min-h-dvh">{children}</main>
          <ToastViewport />
        </div>
      </div>
    )
  }

  const shellStyle = {
    '--shell-bottom': activeTimer
      ? 'calc(60px + 72px + env(safe-area-inset-bottom))'
      : 'calc(60px + env(safe-area-inset-bottom))',
  } as CSSProperties

  return (
    <div className="min-h-dvh bg-[#EDEAE1]">
      <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col bg-paper" style={shellStyle}>
        <main className="flex-1" style={{ paddingBottom: 'calc(var(--shell-bottom) + 16px)' }}>
          {children}
        </main>
        {activeTimer ? <TimerBar /> : null}
        <TabBar />
        <ToastViewport />
      </div>
    </div>
  )
}
