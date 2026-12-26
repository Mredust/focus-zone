// APK 静态导出：临时移出依赖 Node 服务的 app/api 与测试目录，构建结束后恢复
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const holdDir = path.join(root, '.mobile-build-hold')
const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next')
const outDir = path.join(root, 'out')

function collectFiles(dir) {
  const files = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...collectFiles(full))
    else files.push(full)
  }
  return files
}

// Windows 下 Next 静态导出把 segment payload 用反斜杠写成了目录，客户端实际请求的是点分隔的扁平文件名
function flattenSegmentPayloadDirs(dir) {
  let moved = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const full = path.join(dir, entry.name)
    if (entry.name.startsWith('__next.')) {
      for (const file of collectFiles(full)) {
        const rel = path.relative(full, file).split(path.sep).join('.')
        const dest = path.join(dir, `${entry.name}.${rel}`)
        if (existsSync(dest)) rmSync(dest)
        renameSync(file, dest)
        moved += 1
      }
      rmSync(full, { recursive: true, force: true })
    } else {
      moved += flattenSegmentPayloadDirs(full)
    }
  }
  return moved
}

const HOLDS = [
  { from: path.join(root, 'app', 'api'), to: path.join(holdDir, 'api') },
  { from: path.join(root, 'tests'), to: path.join(holdDir, 'tests') },
]

function restoreIfHeld() {
  for (const { from, to } of HOLDS) {
    if (existsSync(to) && !existsSync(from)) renameSync(to, from)
  }
  if (existsSync(holdDir)) rmSync(holdDir, { recursive: true, force: true })
}

// 上次构建被中断时留下的目录先恢复
restoreIfHeld()

const moved = []
try {
  for (const { from, to } of HOLDS) {
    if (!existsSync(from)) continue
    mkdirSync(holdDir, { recursive: true })
    renameSync(from, to)
    moved.push({ from, to })
  }

  const result = spawnSync(process.execPath, [nextBin, 'build'], {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      NEXT_OUTPUT: 'export',
      NEXT_TELEMETRY_DISABLED: '1',
      // 云端接口地址由构建环境变量提供，不在仓库与 APK 中内置线上地址
      ...(process.env.NEXT_PUBLIC_STORAGE_API
        ? { NEXT_PUBLIC_STORAGE_API: process.env.NEXT_PUBLIC_STORAGE_API }
        : {}),
    },
  })

  if (result.status !== 0) {
    process.exitCode = result.status ?? 1
  } else if (!existsSync(path.join(outDir, 'index.html'))) {
    console.error('静态导出失败：未生成 out/index.html')
    process.exitCode = 1
  } else {
    const flattened = flattenSegmentPayloadDirs(outDir)
    if (flattened > 0) console.log(`[build-mobile] flattened ${flattened} segment payload files`)
  }
} finally {
  for (const { from, to } of moved) {
    if (existsSync(to) && !existsSync(from)) renameSync(to, from)
  }
  if (existsSync(holdDir)) rmSync(holdDir, { recursive: true, force: true })
}
