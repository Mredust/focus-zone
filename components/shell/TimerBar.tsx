'use client'

import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { focusStore, useFocusState } from '@/lib/store'
import type { FinishTimerResult } from '@/lib/store'
import { elapsedSeconds } from '@/lib/timer'
import { formatClock } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'

const STORAGE_ERROR = '保存失败：本地存储不可用'

export function TimerBar() {
  const { activeTimer } = useFocusState()
  const { show } = useToast()
  const [now, setNow] = useState(() => Date.now())
  const running = activeTimer?.running ?? false
  const todoId = activeTimer?.todoId ?? null

  useEffect(() => {
    if (!running) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [running, todoId])

  if (!activeTimer) return null

  const elapsed = elapsedSeconds(activeTimer, now)

  function handlePause() {
    if (!focusStore.pauseTimer()) show(STORAGE_ERROR)
  }

  function handleResume() {
    if (!focusStore.resumeTimer()) show(STORAGE_ERROR)
  }

  function handleFinish() {
    const report = ({ record, persisted, skipped }: FinishTimerResult) => {
      if (skipped) return
      if (!persisted) show(STORAGE_ERROR)
      else if (record) show('已保存专注记录')
      else show('专注时长不足 1 分钟，未保存')
    }
    if (!focusStore.isRemoteEnabled()) {
      report(focusStore.finishTimer())
      return
    }
    void focusStore.finishTimerSynced().then(report)
  }

  const isRunning = activeTimer.running

  return (
    <div
      className="fixed left-1/2 z-20 h-[72px] w-full max-w-[430px] -translate-x-1/2 border-t border-line bg-surface"
      style={{ bottom: 'calc(60px + env(safe-area-inset-bottom))' }}
    >
      <div className="flex h-full items-center gap-3 px-4">
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full bg-accent ${isRunning ? 'dot-breathe' : ''}`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="truncate text-[13px] font-medium leading-[1.5] text-ink">
              {activeTimer.title}
            </span>
            <span
              className={`shrink-0 text-[12px] leading-[1.4] ${
                isRunning ? 'text-accent' : 'text-ink-muted'
              }`}
            >
              {isRunning ? '专注中' : '已暂停'}
            </span>
          </div>
          <div
            role="timer"
            aria-label="已专注时长"
            className="font-mono text-[24px] font-medium leading-[1.2] tabular-nums text-ink"
          >
            {formatClock(elapsed)}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isRunning ? (
            <button
              type="button"
              onClick={handlePause}
              className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-[6px] border border-line-strong px-2.5 text-[15px] font-medium leading-[1.2] text-ink active:bg-paper"
            >
              <Pause aria-hidden="true" size={18} strokeWidth={1.75} />
              <span className="text-[13px]">暂停</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResume}
              className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-[6px] border border-line-strong px-2.5 text-[15px] font-medium leading-[1.2] text-ink active:bg-paper"
            >
              <Play aria-hidden="true" size={18} strokeWidth={1.75} />
              <span className="text-[13px]">继续</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleFinish}
            className="flex h-11 items-center justify-center rounded-[6px] bg-accent px-3 text-[13px] font-medium leading-[1.2] text-on-accent active:bg-accent-strong focus-visible:outline-on-accent"
          >
            结束并保存
          </button>
        </div>
      </div>
    </div>
  )
}
