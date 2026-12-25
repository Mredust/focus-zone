'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pause, Play, Square } from 'lucide-react'
import { focusStore, useFocusState } from '@/lib/store'
import type { FinishTimerResult } from '@/lib/store'
import { elapsedSeconds } from '@/lib/timer'
import { formatClock } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'

const STORAGE_ERROR = '保存失败：本地存储不可用'

export function FocusView() {
  const { hydrated, activeTimer } = useFocusState()
  const { show } = useToast()
  const router = useRouter()
  const [now, setNow] = useState(() => Date.now())
  const running = activeTimer?.running ?? false
  const todoId = activeTimer?.todoId ?? null

  useEffect(() => {
    if (hydrated && !activeTimer) router.replace('/todos')
  }, [hydrated, activeTimer, router])

  useEffect(() => {
    if (!running) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [running, todoId])

  if (!hydrated || !activeTimer) return null

  const elapsed = elapsedSeconds(activeTimer, now)

  function handleToggle() {
    const ok = running ? focusStore.pauseTimer() : focusStore.resumeTimer()
    if (!ok) show(STORAGE_ERROR)
  }

  function handleStop() {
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

  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-between px-6"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 56px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 40px)',
      }}
    >
      <div className="w-full max-w-[360px] text-center">
        <p
          role="timer"
          aria-label="已专注时长"
          className="font-mono text-[56px] font-medium leading-[1.05] tabular-nums text-ink"
        >
          {formatClock(elapsed)}
        </p>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-1.5 text-center">
        <p className="max-w-[320px] truncate text-[26px] font-semibold leading-[1.3] text-ink">
          {activeTimer.title}
        </p>
        <p className={`text-[13px] leading-[1.5] ${running ? 'text-accent' : 'text-ink-muted'}`}>
          {running ? '进行中' : '已暂停'}
        </p>
      </div>
      <div className="flex items-center gap-8">
        <button
          type="button"
          onClick={handleToggle}
          aria-label={running ? '暂停' : '继续'}
          className="flex h-16 w-16 items-center justify-center rounded-full border border-line-strong bg-surface text-ink active:bg-paper"
        >
          {running ? (
            <Pause aria-hidden="true" size={26} strokeWidth={1.75} />
          ) : (
            <Play aria-hidden="true" size={26} strokeWidth={1.75} />
          )}
        </button>
        <button
          type="button"
          onClick={handleStop}
          aria-label="结束并保存"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-danger text-on-accent active:bg-[#8A2F23] focus-visible:outline-on-accent"
        >
          <Square aria-hidden="true" size={22} strokeWidth={0} fill="currentColor" />
        </button>
      </div>
    </div>
  )
}
