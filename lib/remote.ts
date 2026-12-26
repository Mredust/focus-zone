import { validateBackupData } from './backup'
import type { BackupData } from './backup'

// 浏览器部署默认走同源接口；APK 静态包构建时通过 NEXT_PUBLIC_STORAGE_API 指向线上 Vercel 接口
const STORAGE_API = process.env.NEXT_PUBLIC_STORAGE_API ?? '/api/storage/'

export async function fetchRemoteState(): Promise<BackupData | null> {
  try {
    const response = await fetch(STORAGE_API, { cache: 'no-store' })
    if (!response.ok) return null
    const body: unknown = await response.json()
    const parsed = validateBackupData(body)
    return parsed.ok ? parsed.data : null
  } catch {
    return null
  }
}

export async function pushRemoteState(data: BackupData): Promise<boolean> {
  try {
    const response = await fetch(STORAGE_API, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    return response.ok
  } catch {
    return false
  }
}
