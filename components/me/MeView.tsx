'use client'

import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Download, Trash2, Upload } from 'lucide-react'
import { focusStore, useFocusState } from '@/lib/store'
import { backupFileName, buildBackup, parseBackup } from '@/lib/backup'
import type { BackupData } from '@/lib/backup'
import { isNativeShell } from '@/lib/platform'
import { useToast } from '@/components/ui/Toast'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Sheet } from '@/components/ui/Sheet'

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // 剪贴板 API 不可用时回退到 execCommand
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false
    area.remove()
    return ok
  } catch {
    return false
  }
}

function readFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    reader.readAsText(file)
  })
}

export function MeView() {
  const { hydrated, todos, focusRecords, activeTimer } = useFocusState()
  const { show } = useToast()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pendingImport, setPendingImport] = useState<BackupData | null>(null)
  const [native, setNative] = useState(false)
  const [exportSheetOpen, setExportSheetOpen] = useState(false)
  const [exportText, setExportText] = useState('')
  const [importSheetOpen, setImportSheetOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 在 APK 原生壳中隐藏文件下载/选择入口，改用复制/粘贴 JSON 的降级方案
  useEffect(() => {
    setNative(isNativeShell())
  }, [])

  const todoCount = todos.filter((t) => !t.completed).length
  const recordCount = focusRecords.length

  function handleClear() {
    const ok = focusStore.clearAll()
    setConfirmOpen(false)
    if (ok) show('已清空所有数据')
    else show('保存失败：本地存储不可用')
  }

  function handleExport() {
    const now = Date.now()
    const backup = buildBackup({ todos, focusRecords, activeTimer }, now)
    if (native) {
      setExportText(JSON.stringify(backup, null, 2))
      setExportSheetOpen(true)
      return
    }
    try {
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = backupFileName(now)
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      show('已导出数据备份')
    } catch {
      show('导出失败：无法生成备份文件')
    }
  }

  async function handleCopyExport() {
    const ok = await copyText(exportText)
    if (ok) show('已复制备份内容')
    else show('复制失败：请长按文本手动复制')
  }

  function handleImportClick() {
    if (native) {
      setImportText('')
      setImportSheetOpen(true)
      return
    }
    fileInputRef.current?.click()
  }

  function handleImportTextConfirm() {
    const result = parseBackup(importText)
    if (!result.ok) {
      show(`导入失败：${result.error}`)
      return
    }
    setImportSheetOpen(false)
    setPendingImport(result.data)
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    let text: string
    try {
      text = await readFileText(file)
    } catch {
      show('导入失败：无法读取文件')
      return
    }
    const result = parseBackup(text)
    if (!result.ok) {
      show(`导入失败：${result.error}`)
      return
    }
    setPendingImport(result.data)
  }

  function handleImportConfirm() {
    if (!pendingImport) return
    const ok = focusStore.importData(pendingImport)
    setPendingImport(null)
    if (ok) show('数据已导入')
    else show('导入失败：本地存储不可用')
  }

  const header = (
    <header className="px-4 pt-6">
      <h1 className="font-serif text-[22px] font-semibold leading-[1.3] text-ink">我的</h1>
    </header>
  )

  return (
    <div className="pb-6">
      {header}
      {hydrated ? (
        <div className="flex flex-col gap-3 px-4 pt-4">
          <section
            aria-labelledby="me-data-title"
            className="rounded-[4px] border border-line bg-surface p-4"
          >
            <h2 id="me-data-title" className="text-[13px] font-medium leading-[1.5] text-ink-muted">
              数据概况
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
            aria-labelledby="me-backup-title"
            className="rounded-[4px] border border-line bg-surface p-4"
          >
            <h2 id="me-backup-title" className="text-[13px] font-medium leading-[1.5] text-ink-muted">
              数据备份
            </h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex h-11 items-center justify-center gap-2 rounded-[6px] border border-line-strong bg-surface text-[15px] font-medium leading-[1.2] text-ink active:bg-paper"
              >
                <Download aria-hidden="true" size={18} strokeWidth={1.75} />
                导出数据
              </button>
              <button
                type="button"
                onClick={handleImportClick}
                className="flex h-11 items-center justify-center gap-2 rounded-[6px] border border-line-strong bg-surface text-[15px] font-medium leading-[1.2] text-ink active:bg-paper"
              >
                <Upload aria-hidden="true" size={18} strokeWidth={1.75} />
                导入数据
              </button>
              <input
                ref={fileInputRef}
                data-testid="import-file-input"
                aria-label="选择备份文件"
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={handleImportFile}
              />
            </div>
            <p className="mt-2 text-[12px] leading-[1.5] text-ink-muted">
              导出的 JSON 备份可导入到其他设备；导入会覆盖当前全部数据。
            </p>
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

        </div>
      ) : (
        <div className="px-4 pt-4">
          <div aria-hidden="true" className="h-28 rounded-[4px] border border-line bg-surface" />
        </div>
      )}
      <p
        data-testid="app-version"
        className="pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 text-[12px] leading-[1.4] text-ink-subtle"
        style={{ bottom: 'calc(var(--shell-bottom, calc(60px + env(safe-area-inset-bottom))) + 8px)' }}
      >
        FocusZone v1.0.0
      </p>
      <ConfirmDialog
        open={confirmOpen}
        title="清空所有数据？"
        description="将删除全部待办、专注记录和正在进行的计时，且无法恢复。"
        confirmLabel="清空"
        destructive
        onConfirm={handleClear}
        onCancel={() => setConfirmOpen(false)}
      />
      <ConfirmDialog
        open={pendingImport !== null}
        title="导入数据？"
        description="导入将覆盖当前全部待办、专注记录和正在进行的计时，且无法撤销。"
        confirmLabel="导入"
        destructive
        onConfirm={handleImportConfirm}
        onCancel={() => setPendingImport(null)}
      />
      <Sheet open={exportSheetOpen} title="导出数据" onClose={() => setExportSheetOpen(false)}>
        <p className="text-[12px] leading-[1.5] text-ink-muted">
          复制下面的 JSON 内容保存，可在其他设备导入。
        </p>
        <textarea
          aria-label="备份 JSON 内容"
          readOnly
          value={exportText}
          className="mt-2 h-48 w-full resize-none rounded-[6px] border border-line bg-paper p-3 font-mono text-[11px] leading-[1.5] text-ink"
        />
        <button
          type="button"
          onClick={handleCopyExport}
          className="mt-3 h-11 w-full rounded-[6px] bg-accent text-[15px] font-medium leading-[1.2] text-on-accent focus-visible:outline-on-accent"
        >
          复制
        </button>
      </Sheet>
      <Sheet open={importSheetOpen} title="导入数据" onClose={() => setImportSheetOpen(false)}>
        <p className="text-[12px] leading-[1.5] text-ink-muted">
          粘贴之前导出的备份 JSON 内容，导入会覆盖当前全部数据。
        </p>
        <textarea
          aria-label="粘贴备份 JSON"
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
          placeholder="粘贴备份 JSON"
          className="mt-2 h-48 w-full resize-none rounded-[6px] border border-line bg-paper p-3 font-mono text-[11px] leading-[1.5] text-ink"
        />
        <button
          type="button"
          onClick={handleImportTextConfirm}
          className="mt-3 h-11 w-full rounded-[6px] bg-accent text-[15px] font-medium leading-[1.2] text-on-accent focus-visible:outline-on-accent"
        >
          解析并导入
        </button>
      </Sheet>
    </div>
  )
}
