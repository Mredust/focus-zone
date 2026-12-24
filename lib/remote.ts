import { validateBackupData } from './backup'
import type { BackupData } from './backup'

const STORAGE_API = '/api/storage/'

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
