'use client'

import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

type SheetProps = {
  open: boolean
  title: string
  variant?: 'bottom' | 'center'
  onClose: () => void
  children: ReactNode
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function Sheet({ open, title, variant = 'bottom', onClose, children }: SheetProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    restoreRef.current = document.activeElement as HTMLElement | null
    const panel = panelRef.current
    if (panel) {
      const target =
        panel.querySelector<HTMLElement>('[data-autofocus]') ??
        panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
      target?.focus()
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const p = panelRef.current
      if (!p) return
      const focusables = Array.from(p.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      const previous = restoreRef.current
      if (previous && previous.isConnected) previous.focus()
    }
  }, [open])

  if (!open) return null

  const centered = variant === 'center'

  return (
    <div
      className={`fixed inset-0 z-40 flex justify-center ${
        centered ? 'items-center px-4' : 'items-end'
      }`}
    >
      <div
        aria-hidden="true"
        className="overlay-enter absolute inset-0 bg-[rgba(22,22,22,0.36)]"
        onClick={() => onCloseRef.current()}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative z-10 flex w-full flex-col bg-surface ${
          centered
            ? 'pop-enter max-w-[360px] rounded-[12px] border border-line'
            : 'drawer-enter mx-auto max-w-[430px] rounded-t-[14px] border-t border-line'
        }`}
        style={{
          maxHeight: '90dvh',
          paddingBottom: centered ? undefined : 'env(safe-area-inset-bottom)',
        }}
      >
        <div className={`flex items-center justify-between gap-2 ${centered ? 'px-5 pt-5' : 'px-4 pt-4'}`}>
          <h2 id={titleId} className="min-w-0 truncate font-serif text-[18px] font-semibold leading-[1.3] text-ink">
            {title}
          </h2>
          <button
            type="button"
            aria-label="关闭"
            onClick={() => onCloseRef.current()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] text-ink-muted"
          >
            <X aria-hidden="true" size={20} strokeWidth={1.75} />
          </button>
        </div>
        <div
          className={`min-h-0 overflow-y-auto overscroll-contain ${
            centered ? 'px-5 pb-5 pt-2' : 'px-4 pb-4 pt-2'
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
