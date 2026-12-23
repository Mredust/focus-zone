'use client'

import { useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { MoreHorizontal } from 'lucide-react'
import type { Todo } from '@/lib/types'
import { formatDateTime, formatDuration } from '@/lib/format'
import { decideSwipe } from '@/lib/gesture'
import { ActionSheet } from './ActionSheet'

type TimerState = 'none' | 'own' | 'other'

type TodoItemProps = {
  todo: Todo
  accumulatedSec: number
  timerState: TimerState
  onEdit: () => void
  onStart: () => void
  onComplete: () => void
  onDelete: () => void
}

const START_BUTTON_BASE =
  'flex h-11 shrink-0 items-center rounded-[6px] px-3 text-[15px] font-medium leading-[1.2] transition-colors duration-150'

const LONG_PRESS_MS = 500
const MOVE_CANCEL_PX = 10
const SWIPE_ACTION_WIDTH = 72
const SWIPE_OPEN_OFFSET = SWIPE_ACTION_WIDTH * 2

function startButtonClass(timerState: TimerState): string {
  if (timerState === 'own') {
    return `${START_BUTTON_BASE} cursor-not-allowed border border-line bg-accent-soft text-accent`
  }
  if (timerState === 'other') {
    return `${START_BUTTON_BASE} border border-line text-ink-subtle opacity-60`
  }
  return `${START_BUTTON_BASE} border border-line-strong text-accent active:bg-accent-soft`
}

type GestureState = {
  startX: number
  startY: number
  longPressTimer: ReturnType<typeof setTimeout> | null
  longPressFired: boolean
  moved: boolean
}

export function TodoItem({
  todo,
  accumulatedSec,
  timerState,
  onEdit,
  onStart,
  onComplete,
  onDelete,
}: TodoItemProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [swipeOpen, setSwipeOpen] = useState(false)
  const gestureRef = useRef<GestureState | null>(null)
  const suppressClickRef = useRef(false)

  useEffect(() => {
    return () => {
      if (gestureRef.current?.longPressTimer) clearTimeout(gestureRef.current.longPressTimer)
    }
  }, [])

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    suppressClickRef.current = false
    if (gestureRef.current?.longPressTimer) clearTimeout(gestureRef.current.longPressTimer)
    const g: GestureState = {
      startX: event.clientX,
      startY: event.clientY,
      longPressTimer: setTimeout(() => {
        g.longPressFired = true
        setMenuOpen(true)
      }, LONG_PRESS_MS),
      longPressFired: false,
      moved: false,
    }
    gestureRef.current = g
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const g = gestureRef.current
    if (!g) return
    const dx = event.clientX - g.startX
    const dy = event.clientY - g.startY
    if (Math.abs(dx) > MOVE_CANCEL_PX || Math.abs(dy) > MOVE_CANCEL_PX) {
      g.moved = true
      if (g.longPressTimer) {
        clearTimeout(g.longPressTimer)
        g.longPressTimer = null
      }
    }
  }

  function endGesture(event: ReactPointerEvent<HTMLDivElement>) {
    const g = gestureRef.current
    if (!g) return
    if (g.longPressTimer) {
      clearTimeout(g.longPressTimer)
      g.longPressTimer = null
    }
    gestureRef.current = null
    const decision = decideSwipe(g.startX, g.startY, event.clientX, event.clientY)
    if (decision === 'open') setSwipeOpen(true)
    else if (decision === 'close') setSwipeOpen(false)
    if (decision !== 'none' || g.moved || g.longPressFired) {
      suppressClickRef.current = true
    }
  }

  function handlePointerCancel() {
    const g = gestureRef.current
    if (g?.longPressTimer) clearTimeout(g.longPressTimer)
    gestureRef.current = null
  }

  function handleRowClick(event: ReactMouseEvent<HTMLButtonElement>) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (swipeOpen) {
      setSwipeOpen(false)
      return
    }
    onEdit()
  }

  return (
    <li className="relative overflow-hidden border-b border-line">
      {swipeOpen ? (
        <div className="absolute inset-y-0 right-0 z-0 flex">
          <button
            type="button"
            onClick={() => {
              setSwipeOpen(false)
              onComplete()
            }}
            className="flex w-[72px] items-center justify-center bg-accent-soft text-[13px] font-medium leading-[1.4] text-accent"
          >
            完成
          </button>
          <button
            type="button"
            onClick={() => {
              setSwipeOpen(false)
              onDelete()
            }}
            className="flex w-[72px] items-center justify-center bg-danger text-[13px] font-medium leading-[1.4] text-on-accent focus-visible:outline-on-accent"
          >
            删除
          </button>
        </div>
      ) : null}
      <div
        data-testid="todo-row-foreground"
        className="relative z-10 touch-pan-y bg-paper transition-transform duration-200"
        style={{ transform: swipeOpen ? `translateX(-${SWIPE_OPEN_OFFSET}px)` : 'translateX(0px)' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endGesture}
        onPointerCancel={handlePointerCancel}
      >
        <div className="flex items-center gap-2 px-4 py-3">
          <button
            type="button"
            onClick={handleRowClick}
            className="flex min-h-[44px] min-w-0 flex-1 flex-col items-start justify-center text-left"
          >
            <span className="w-full truncate text-[16px] font-medium leading-[1.5] text-ink">{todo.title}</span>
            <span className="mt-0.5 text-[13px] leading-[1.5] text-ink-muted">
              创建于 {formatDateTime(todo.createdAt)}
            </span>
            {accumulatedSec > 0 ? (
              <span className="text-[13px] leading-[1.5] text-ink-muted">
                累计 {formatDuration(accumulatedSec)}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={onStart}
            onPointerDown={(event) => event.stopPropagation()}
            disabled={timerState === 'own'}
            aria-disabled={timerState === 'other' ? 'true' : undefined}
            className={startButtonClass(timerState)}
          >
            {timerState === 'own' ? '计时中' : '开始专注'}
          </button>
          <button
            type="button"
            aria-label="更多操作"
            onClick={() => setMenuOpen(true)}
            onPointerDown={(event) => event.stopPropagation()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] text-ink-muted"
          >
            <MoreHorizontal aria-hidden="true" size={20} strokeWidth={1.75} />
          </button>
        </div>
      </div>
      <ActionSheet
        open={menuOpen}
        title={todo.title}
        onEdit={() => {
          setMenuOpen(false)
          onEdit()
        }}
        onComplete={() => {
          setMenuOpen(false)
          onComplete()
        }}
        onDelete={() => {
          setMenuOpen(false)
          onDelete()
        }}
        onClose={() => setMenuOpen(false)}
      />
    </li>
  )
}
