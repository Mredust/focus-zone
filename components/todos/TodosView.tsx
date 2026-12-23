'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { focusStore, useFocusState } from '@/lib/store'
import type { Todo } from '@/lib/types'
import { formatDateWithWeekday } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { TodoItem } from './TodoItem'
import { TodoSheet } from './TodoSheet'

const STORAGE_ERROR = '保存失败：本地存储不可用'

type SheetState = { mode: 'create' } | { mode: 'edit'; todo: Todo }

export function TodosView() {
  const { hydrated, todos, activeTimer, focusRecords } = useFocusState()
  const { show } = useToast()
  const router = useRouter()
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Todo | null>(null)

  const visible = todos.filter((t) => !t.completed)

  const accumulatedByTodo = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of focusRecords) {
      map.set(r.todoId, (map.get(r.todoId) ?? 0) + r.durationSec)
    }
    return map
  }, [focusRecords])

  function handleStart(todo: Todo) {
    const result = focusStore.startTimer(todo.id)
    if (result === 'started') router.push('/focus')
    else if (result === 'blocked') show('当前有待办正在计时，请先结束')
    else if (result === 'storage-error') show(STORAGE_ERROR)
  }

  function handleComplete(todo: Todo) {
    if (focusStore.completeTodo(todo.id)) show('已完成')
    else show(STORAGE_ERROR)
  }

  function handleSave(title: string) {
    if (!sheet) return
    const ok =
      sheet.mode === 'create'
        ? focusStore.addTodo(title)
        : focusStore.updateTodoTitle(sheet.todo.id, title)
    setSheet(null)
    if (!ok) show(STORAGE_ERROR)
  }

  function handleConfirmDelete() {
    if (!pendingDelete) return
    const ok = focusStore.deleteTodo(pendingDelete.id)
    setPendingDelete(null)
    if (!ok) show(STORAGE_ERROR)
  }

  const header = (
    <header className="flex items-start justify-between gap-2 px-4 pt-6">
      <div>
        <h1 className="font-serif text-[22px] font-semibold leading-[1.3] text-ink">待办</h1>
        {hydrated ? (
          <p className="mt-1 text-[13px] leading-[1.5] text-ink-muted">
            {formatDateWithWeekday(Date.now())}
          </p>
        ) : (
          <p aria-hidden="true" className="mt-1 h-[20px]" />
        )}
      </div>
      <button
        type="button"
        aria-label="新增待办"
        onClick={() => setSheet({ mode: 'create' })}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-line-strong bg-surface text-ink active:bg-paper"
      >
        <Plus aria-hidden="true" size={22} strokeWidth={1.75} />
      </button>
    </header>
  )

  if (!hydrated) {
    return (
      <div>
        {header}
        <div className="px-4 pt-6">
          <div aria-hidden="true" className="h-24 rounded-[4px] border border-line bg-surface" />
        </div>
      </div>
    )
  }

  return (
    <div>
      {header}
      {visible.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <p className="text-[13px] leading-[1.5] text-ink-muted">
            当前没有待办，点击右上角 + 创建一个吧
          </p>
          <button
            type="button"
            onClick={() => setSheet({ mode: 'create' })}
            className="mt-4 h-11 rounded-[6px] bg-accent px-5 text-[15px] font-medium leading-[1.2] text-on-accent active:bg-accent-strong focus-visible:outline-on-accent"
          >
            新建待办
          </button>
        </div>
      ) : (
        <ul className="mt-4">
          {visible.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              accumulatedSec={accumulatedByTodo.get(todo.id) ?? 0}
              timerState={
                !activeTimer ? 'none' : activeTimer.todoId === todo.id ? 'own' : 'other'
              }
              onEdit={() => setSheet({ mode: 'edit', todo })}
              onStart={() => handleStart(todo)}
              onComplete={() => handleComplete(todo)}
              onDelete={() => setPendingDelete(todo)}
            />
          ))}
        </ul>
      )}
      <TodoSheet
        open={sheet !== null}
        mode={sheet?.mode ?? 'create'}
        initialTitle={sheet?.mode === 'edit' ? sheet.todo.title : ''}
        onSave={handleSave}
        onClose={() => setSheet(null)}
      />
      <ConfirmDialog
        open={pendingDelete !== null}
        title="删除这条待办？"
        description="删除后无法恢复，相关专注记录会保留。"
        confirmLabel="删除"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
