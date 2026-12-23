'use client'

import { CheckCircle2, Pencil, Trash2 } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'

type ActionSheetProps = {
  open: boolean
  title: string
  onEdit: () => void
  onComplete: () => void
  onDelete: () => void
  onClose: () => void
}

export function ActionSheet({ open, title, onEdit, onComplete, onDelete, onClose }: ActionSheetProps) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <div className="flex flex-col gap-2 pb-2">
        <button
          type="button"
          onClick={onComplete}
          className="flex h-11 items-center gap-2.5 rounded-[6px] px-2 text-left text-[15px] font-medium leading-[1.2] text-ink"
        >
          <CheckCircle2 aria-hidden="true" size={20} strokeWidth={1.75} className="text-accent" />
          完成
        </button>
        <button
          type="button"
          onClick={onEdit}
          className="flex h-11 items-center gap-2.5 rounded-[6px] px-2 text-left text-[15px] font-medium leading-[1.2] text-ink"
        >
          <Pencil aria-hidden="true" size={20} strokeWidth={1.75} className="text-accent" />
          编辑
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="flex h-11 items-center gap-2.5 rounded-[6px] px-2 text-left text-[15px] font-medium leading-[1.2] text-danger"
        >
          <Trash2 aria-hidden="true" size={20} strokeWidth={1.75} />
          删除
        </button>
        <button
          type="button"
          onClick={onClose}
          className="mt-2 h-11 rounded-[6px] border border-line-strong text-[15px] font-medium leading-[1.2] text-ink"
        >
          取消
        </button>
      </div>
    </Sheet>
  )
}
