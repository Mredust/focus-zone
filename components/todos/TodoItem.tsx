'use client'

import { useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import type { Todo } from '@/lib/types'
import { formatDateTime, formatDuration } from '@/lib/format'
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

function startButtonClass(timerState: TimerState): string {
  if (timerState === 'own') {
    return `${START_BUTTON_BASE} cursor-not-allowed border border-line bg-accent-soft text-accent`
  }
  if (timerState === 'other') {
    return `${START_BUTTON_BASE} border border-line text-ink-subtle opacity-60`
  }
  return `${START_BUTTON_BASE} border border-line-strong text-accent active:bg-accent-soft`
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

  return (
    <li className="relative overflow-hidden border-b border-line">
      <div className="flex items-center gap-2 px-4 py-3">
        <button
          type="button"
          onClick={onEdit}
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
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] text-ink-muted"
        >
          <MoreHorizontal aria-hidden="true" size={20} strokeWidth={1.75} />
        </button>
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
