'use client'

import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import type { Todo } from '@/lib/types'
import { manualRecordEndAt } from '@/lib/manual'
import type { ManualDurationInput } from '@/lib/manual'
import { Sheet } from '@/components/ui/Sheet'

type ManualRecordSheetProps = {
  open: boolean
  todos: Todo[]
  today: string
  onConfirm: (date: string, entries: ManualDurationInput[]) => string | null
  onClose: () => void
}

export function ManualRecordSheet({ open, todos, today, onConfirm, onClose }: ManualRecordSheetProps) {
  const dateId = useId()
  const [date, setDate] = useState(today)
  const [values, setValues] = useState<Record<string, { hours: string; minutes: string }>>({})
  const [error, setError] = useState<string | null>(null)

  function updateField(todoId: string, field: 'hours' | 'minutes', value: string) {
    setValues((prev) => ({
      ...prev,
      [todoId]: {
        hours: prev[todoId]?.hours ?? '',
        minutes: prev[todoId]?.minutes ?? '',
        [field]: value,
      },
    }))
    if (error) setError(null)
  }

  useEffect(() => {
    if (open) {
      setDate(today)
      setValues({})
      setError(null)
    }
  }, [open, today])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (todos.length === 0) {
      setError('暂无待办，请先去待办页创建任务')
      return
    }
    if (manualRecordEndAt(date, Date.now()) === null) {
      setError('请选择有效的日期')
      return
    }
    const entries: ManualDurationInput[] = []
    for (const todo of todos) {
      const rawHours = values[todo.id]?.hours.trim() ?? ''
      const rawMinutes = values[todo.id]?.minutes.trim() ?? ''
      const hours = rawHours === '' ? 0 : Number(rawHours)
      const mins = rawMinutes === '' ? 0 : Number(rawMinutes)
      if (!Number.isFinite(hours) || !Number.isFinite(mins) || hours < 0 || mins < 0) continue
      const totalMinutes = hours * 60 + mins
      if (totalMinutes <= 0) continue
      entries.push({ todoId: todo.id, minutes: totalMinutes })
    }
    if (entries.length === 0) {
      setError('请输入至少一个大于 0 的时长')
      return
    }
    const message = onConfirm(date, entries)
    if (message) {
      setError(message)
      return
    }
    setError(null)
  }

  return (
    <Sheet open={open} title="添加专注记录" variant="center" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor={dateId} className="block text-[13px] leading-[1.5] text-ink-muted">
            日期
          </label>
          <input
            id={dateId}
            data-autofocus
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value)
              if (error) setError(null)
            }}
            className="mt-1.5 h-11 w-full rounded-[6px] border border-line-strong bg-surface px-2 text-[16px] leading-[1.5] text-ink"
          />
        </div>
        <div className="mt-3">
          <p className="text-[13px] leading-[1.5] text-ink-muted">
            选择待办并填写当日专注时长（小时 / 分钟）
          </p>
          {todos.length === 0 ? (
            <p className="mt-2 rounded-[6px] border border-dashed border-line-strong px-3 py-4 text-center text-[13px] leading-[1.5] text-ink-muted">
              暂无待办，请先去待办页创建任务
            </p>
          ) : (
            <ul className="mt-2 flex max-h-[240px] flex-col gap-2 overflow-y-auto">
              {todos.map((todo) => (
                <li
                  key={todo.id}
                  className="flex items-center justify-between gap-3 rounded-[6px] border border-line px-3 py-2"
                >
                  <span className="min-w-0 flex-1 truncate text-[15px] leading-[1.4] text-ink">
                    {todo.title}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      placeholder="0"
                      aria-label={`${todo.title} 小时`}
                      value={values[todo.id]?.hours ?? ''}
                      onChange={(event) => updateField(todo.id, 'hours', event.target.value)}
                      className="h-9 w-12 rounded-[6px] border border-line-strong bg-surface px-1.5 text-right text-[15px] leading-[1.2] tabular-nums text-ink"
                    />
                    <span className="text-[12px] leading-[1.4] text-ink-muted">小时</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={59}
                      step={1}
                      placeholder="0"
                      aria-label={`${todo.title} 分钟`}
                      value={values[todo.id]?.minutes ?? ''}
                      onChange={(event) => updateField(todo.id, 'minutes', event.target.value)}
                      className="ml-1 h-9 w-12 rounded-[6px] border border-line-strong bg-surface px-1.5 text-right text-[15px] leading-[1.2] tabular-nums text-ink"
                    />
                    <span className="text-[12px] leading-[1.4] text-ink-muted">分钟</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div
          role={error ? 'alert' : undefined}
          className="mt-2 min-h-[20px] text-[13px] leading-[1.5] text-danger"
        >
          {error}
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-[6px] border border-line-strong text-[15px] font-medium leading-[1.2] text-ink"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={todos.length === 0}
            className="h-11 flex-1 rounded-[6px] bg-accent text-[15px] font-medium leading-[1.2] text-on-accent active:bg-accent-strong focus-visible:outline-on-accent disabled:opacity-40"
          >
            添加
          </button>
        </div>
      </form>
    </Sheet>
  )
}
