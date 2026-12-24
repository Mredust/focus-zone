import { NextResponse } from 'next/server'
import { readCloudState, writeCloudState } from '@/lib/db'
import { validateBackupData } from '@/lib/backup'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const data = await readCloudState()
    return NextResponse.json(data)
  } catch (error) {
    console.error('[api/storage] 读取云端数据失败', error)
    return NextResponse.json({ error: '读取云端数据失败' }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: '请求体不是有效的 JSON' }, { status: 400 })
  }
  const parsed = validateBackupData(body)
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }
  try {
    await writeCloudState(parsed.data)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[api/storage] 保存云端数据失败', error)
    return NextResponse.json({ error: '保存云端数据失败' }, { status: 500 })
  }
}
