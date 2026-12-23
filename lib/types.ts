export type Todo = {
  id: string
  title: string
  createdAt: number
  completed: boolean
}

export type FocusRecord = {
  id: string
  todoId: string
  title: string
  startAt: number
  endAt: number
  durationSec: number
}

export type ActiveTimer = {
  todoId: string
  title: string
  startAt: number
  accumulatedSec: number
  running: boolean
}
