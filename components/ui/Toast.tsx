'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useFocusState } from '@/lib/store'

type ToastContextValue = {
  message: string | null
  show(message: string): void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const show = useCallback((next: string) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setMessage(next)
    timerRef.current = setTimeout(() => {
      setMessage(null)
      timerRef.current = null
    }, 3000)
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  return <ToastContext.Provider value={{ message, show }}>{children}</ToastContext.Provider>
}

export function useToast(): { show(message: string): void } {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return { show: ctx.show }
}

export function ToastViewport() {
  const ctx = useContext(ToastContext)
  const { activeTimer } = useFocusState()
  if (!ctx || ctx.message === null) return null

  const bottom = activeTimer
    ? 'calc(60px + env(safe-area-inset-bottom) + 8px + 72px)'
    : 'calc(60px + env(safe-area-inset-bottom) + 8px)'

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 z-50 w-full max-w-[430px] -translate-x-1/2 px-4"
      style={{ bottom }}
    >
      <div className="toast-enter mx-auto w-fit max-w-full rounded-full border border-line bg-surface px-4 py-2.5 text-[13px] leading-[1.5] text-ink">
        {ctx.message}
      </div>
    </div>
  )
}
