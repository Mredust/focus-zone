import { NextResponse } from 'next/server'
import { readCloudState, writeCloudState } from '@/lib/db'
import { validateBackupData } from '@/lib/backup'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// APK 内 WebView 来源为 https://localhost，需要跨域访问线上接口
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function GET() {
  try {
    const data = await readCloudState()
    return NextResponse.json(data, { headers: CORS_HEADERS })
  } catch (error) {
    console.error('[api/storage] 读取云端数据失败', error)
    return NextResponse.json({ error: '读取云端数据失败' }, { status: 500, headers: CORS_HEADERS })
  }
}

export async function PUT(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: '请求体不是有效的 JSON' }, { status: 400, headers: CORS_HEADERS })
  }
  const parsed = validateBackupData(body)
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: CORS_HEADERS })
  }
  try {
    await writeCloudState(parsed.data)
    return NextResponse.json({ ok: true }, { headers: CORS_HEADERS })
  } catch (error) {
    console.error('[api/storage] 保存云端数据失败', error)
    return NextResponse.json({ error: '保存云端数据失败' }, { status: 500, headers: CORS_HEADERS })
  }
}
