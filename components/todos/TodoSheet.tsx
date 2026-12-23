'use client'

import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { Sheet } from '@/components/ui/Sheet'

type TodoSheetProps = {
  open: boolean
  mode: 'create' | 'edit'
  initialTitle?: string
  onSave: (title: string) => void
  onClose: () => void
}

export function TodoSheet({ open, mode, initialTitle = '', onSave, onClose }: TodoSheetProps) {
  const inputId = useId()
  const [value, setValue] = useState(initialTitle)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setValue(initialTitle)
      setError(null)
    }
  }, [open, initialTitle])

  const count = [...value].length

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = value.trim()
    const length = [...trimmed].length
    if (length === 0) {
      setError('请输入待办标题')
      return
    }
    if (length > 50) {
      setError('标题不超过 50 字')
      return
    }
    setError(null)
    onSave(trimmed)
  }

  return (
    <Sheet
      open={open}
      title={mode === 'create' ? '新建待办' : '编辑待办'}
      variant="center"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor={inputId} className="block text-[13px] leading-[1.5] text-ink-muted">
          标题
        </label>
        <input
          id={inputId}
          data-autofocus
          type="text"
          value={value}
          maxLength={50}
          placeholder="要专注做什么？"
          onChange={(event) => {
            setValue(event.target.value)
            if (error) setError(null)
          }}
          className="mt-1.5 h-11 w-full rounded-[6px] border border-line-strong bg-surface px-3 text-[16px] leading-[1.5] text-ink placeholder:text-ink-subtle"
        />
        <div className="mt-1 flex items-start justify-between gap-2">
          <div
            role={error ? 'alert' : undefined}
            className="min-h-[20px] text-[13px] leading-[1.5] text-danger"
          >
            {error}
          </div>
          <span className="shrink-0 text-[12px] leading-[1.4] tabular-nums text-ink-subtle">
            {count}/50
          </span>
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-[6px] border border-line-strong text-[15px] font-medium leading-[1.2] text-ink"
          >
            取消
          </button>
          <button
            type="submit"
            className="h-11 flex-1 rounded-[6px] bg-accent text-[15px] font-medium leading-[1.2] text-on-accent active:bg-accent-strong focus-visible:outline-on-accent"
          >
            保存
          </button>
        </div>
      </form>
    </Sheet>
  )
}
