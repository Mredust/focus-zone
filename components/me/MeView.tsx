'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { focusStore, useFocusState } from '@/lib/store'
import { useToast } from '@/components/ui/Toast'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'

export function MeView() {
  const { hydrated, todos, focusRecords } = useFocusState()
  const { show } = useToast()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const todoCount = todos.filter((t) => !t.completed).length
  const recordCount = focusRecords.length

  function handleClear() {
    const ok = focusStore.clearAll()
    setConfirmOpen(false)
    if (ok) show('已清空所有数据')
    else show('保存失败：本地存储不可用')
  }

  const header = (
    <header className="px-4 pt-6">
      <h1 className="font-serif text-[22px] font-semibold leading-[1.3] text-ink">我的</h1>
    </header>
  )

  return (
    <div>
      {header}
      {hydrated ? (
        <div className="flex flex-col gap-3 px-4 pt-4">
          <section
            aria-labelledby="me-data-title"
            className="rounded-[4px] border border-line bg-surface p-4"
          >
            <h2 id="me-data-title" className="text-[13px] font-medium leading-[1.5] text-ink-muted">
              本地数据概况
            </h2>
            <dl className="mt-2 divide-y divide-line">
              <div className="flex items-center justify-between py-3">
                <dt className="text-[16px] leading-[1.5] text-ink">待办</dt>
                <dd data-testid="todo-count" className="text-[16px] leading-[1.5] text-ink-muted">
                  {todoCount} 条
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[16px] leading-[1.5] text-ink">专注记录</dt>
                <dd data-testid="record-count" className="text-[16px] leading-[1.5] text-ink-muted">
                  {recordCount} 条
                </dd>
              </div>
            </dl>
          </section>

          <section
            aria-labelledby="me-clear-title"
            className="rounded-[4px] border border-line bg-surface p-4"
          >
            <h2 id="me-clear-title" className="sr-only">
              清空数据
            </h2>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-[6px] border border-danger text-[15px] font-medium leading-[1.2] text-danger active:bg-danger-soft"
            >
              <Trash2 aria-hidden="true" size={20} strokeWidth={1.75} />
              清空所有数据
            </button>
          </section>

          <section
            aria-labelledby="me-about-title"
            className="rounded-[4px] border border-line bg-surface p-4"
          >
            <h2 id="me-about-title" className="text-[13px] font-medium leading-[1.5] text-ink-muted">
              关于 FocusZone
            </h2>
            <p className="mt-2 text-[16px] leading-[1.5] text-ink">版本 1.0.0</p>
            <p className="mt-1 text-[13px] leading-[1.5] text-ink-muted">
              数据仅保存在本设备浏览器，不上传、不同步。
            </p>
          </section>
        </div>
      ) : (
        <div className="px-4 pt-4">
          <div aria-hidden="true" className="h-28 rounded-[4px] border border-line bg-surface" />
        </div>
      )}
      <ConfirmDialog
        open={confirmOpen}
        title="清空所有数据？"
        description="将删除全部待办、专注记录和正在进行的计时，且无法恢复。"
        confirmLabel="清空"
        destructive
        onConfirm={handleClear}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
