import type { Todo, ActiveTimer, FocusRecord } from './types'

export function elapsedSeconds(timer: ActiveTimer, now: number): number {
  if (!timer.running) return timer.accumulatedSec
  return timer.accumulatedSec + Math.max(0, Math.floor((now - timer.startAt) / 1000))
}

export function beginTimer(todo: Pick<Todo, 'id' | 'title'>, now: number): ActiveTimer {
  return { todoId: todo.id, title: todo.title, startAt: now, accumulatedSec: 0, running: true }
}

export function pauseTimer(timer: ActiveTimer, now: number): ActiveTimer {
  if (!timer.running) return timer
  return { ...timer, accumulatedSec: elapsedSeconds(timer, now), running: false, startAt: now }
}

export function resumeTimer(timer: ActiveTimer, now: number): ActiveTimer {
  if (timer.running) return timer
  return { ...timer, startAt: now, running: true }
}

export const MIN_RECORD_SEC = 60

export function finishTimer(timer: ActiveTimer, now: number, id: string): FocusRecord | null {
  const durationSec = elapsedSeconds(timer, now)
  if (durationSec < MIN_RECORD_SEC) return null
  return {
    id,
    todoId: timer.todoId,
    title: timer.title,
    startAt: now - durationSec * 1000,
    endAt: now,
    durationSec,
  }
}
