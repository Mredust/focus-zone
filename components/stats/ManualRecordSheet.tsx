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
  const [values, setValues] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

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
      const raw = values[todo.id]?.trim() ?? ''
      if (raw === '') continue
      const minutes = Number(raw)
      if (!Number.isFinite(minutes) || minutes <= 0) continue
      entries.push({ todoId: todo.id, minutes })
    }
    if (entries.length === 0) {
      setError('请输入至少一个大于 0 的分钟数')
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
          <p className="text-[13px] leading-[1.5] text-ink-muted">选择待办并填写当日专注时长</p>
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
                  <div className="flex shrink-0 items-center gap-1.5">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={1440}
                      step={1}
                      placeholder="0"
                      aria-label={`${todo.title} 时长（分钟）`}
                      value={values[todo.id] ?? ''}
                      onChange={(event) => {
                        const next = event.target.value
                        setValues((prev) => ({ ...prev, [todo.id]: next }))
                        if (error) setError(null)
                      }}
                      className="h-9 w-20 rounded-[6px] border border-line-strong bg-surface px-2 text-right text-[15px] leading-[1.2] tabular-nums text-ink"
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
