'use client'

import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { customRange } from '@/lib/stats'
import { Sheet } from '@/components/ui/Sheet'

type CustomRangeDialogProps = {
  open: boolean
  start: string
  end: string
  onConfirm: (start: string, end: string) => void
  onClose: () => void
}

export function CustomRangeDialog({ open, start, end, onConfirm, onClose }: CustomRangeDialogProps) {
  const startId = useId()
  const endId = useId()
  const [draftStart, setDraftStart] = useState(start)
  const [draftEnd, setDraftEnd] = useState(end)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setDraftStart(start)
      setDraftEnd(end)
      setError(null)
    }
  }, [open, start, end])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (customRange(draftStart, draftEnd) === null) {
      setError('请选择有效的起止日期')
      return
    }
    setError(null)
    onConfirm(draftStart, draftEnd)
  }

  return (
    <Sheet open={open} title="自定义时间范围" variant="center" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor={startId} className="block text-[13px] leading-[1.5] text-ink-muted">
              开始日期
            </label>
            <input
              id={startId}
              data-autofocus
              type="date"
              value={draftStart}
              onChange={(event) => {
                setDraftStart(event.target.value)
                if (error) setError(null)
              }}
              className="mt-1.5 h-11 w-full rounded-[6px] border border-line-strong bg-surface px-2 text-[16px] leading-[1.5] text-ink"
            />
          </div>
          <div>
            <label htmlFor={endId} className="block text-[13px] leading-[1.5] text-ink-muted">
              结束日期
            </label>
            <input
              id={endId}
              type="date"
              value={draftEnd}
              onChange={(event) => {
                setDraftEnd(event.target.value)
                if (error) setError(null)
              }}
              className="mt-1.5 h-11 w-full rounded-[6px] border border-line-strong bg-surface px-2 text-[16px] leading-[1.5] text-ink"
            />
          </div>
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
            className="h-11 flex-1 rounded-[6px] bg-accent text-[15px] font-medium leading-[1.2] text-on-accent active:bg-accent-strong focus-visible:outline-on-accent"
          >
            确定
          </button>
        </div>
      </form>
    </Sheet>
  )
}
