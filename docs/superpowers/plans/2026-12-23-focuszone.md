# FocusZone 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按 PRD 与设计文档构建一个本地优先、移动端优先的极简专注与待办应用：待办 CRUD、正向计时、专注统计（卡片 + 环形分布图）、本地数据管理，静态导出、离线可用。

**Architecture:** Next.js App Router 静态导出；纯函数核心（storage / format / timer / stats / gesture）+ 模块级 store（`useSyncExternalStore`）+ 客户端视图组件；页面外壳为 Server Component，交互全部下沉到 Client Component；数据只存在 localStorage 的三个 key 中。

**Tech Stack:** Next.js（App Router）+ React + TypeScript（strict）+ Tailwind CSS v4 + lucide-react；测试用 Vitest + jsdom + Testing Library；运行时零后端、零网络请求。

**Spec:** `docs/superpowers/specs/2026-12-23-focuszone-design.md`

## Global Constraints

- 目标宽度 375–430px；可点击区域 ≥ 44×44px，相邻间距 ≥ 8px；无横向滚动；底部固定区适配 `env(safe-area-inset-bottom)`。
- 运行时零网络请求：系统字体栈、无远程图片/脚本、无在线字体；`next.config.ts` 必须 `output: 'export'`、`trailingSlash: true`、`images: { unoptimized: true }`；部署在根路径，不配置 `basePath`。
- localStorage key 固定：`fz_todos`、`fz_active_timer`、`fz_focus_records`；写入失败不抛错，返回 `false` 并由 UI Toast「保存失败：本地存储不可用」。
- 运行时依赖只允许 `next`、`react`、`react-dom`、`lucide-react`；开发依赖只允许 `typescript`、`@types/node`、`@types/react`、`@types/react-dom`、`tailwindcss`、`@tailwindcss/postcss`、`vitest`、`jsdom`、`@vitejs/plugin-react`、`@testing-library/react`、`@testing-library/user-event`、`@testing-library/jest-dom`。
- 设计令牌（必须原值使用）：paper `#F7F5EF`、surface `#FFFDF8`、ink `#161616`、ink-muted `#5A574F`、ink-subtle `#6B6860`、line `#DFDACE`、line-strong `#C9C3B4`、accent `#1F5F5B`、accent-strong `#174A47`、accent-soft `#E2ECE9`、on-accent `#FBF9F4`、danger `#A13A2B`、danger-soft `#F5E4DF`；饼图色 `#1F5F5B`、`#C1853A`、`#54698A`、`#9B4A3B`、`#7C8B4F`、`#A8A296`。
- 文案固定：空待办「当前没有待办，点击右上角 + 创建一个吧」；空统计「暂无专注记录」；Toast「已保存专注记录」「专注时长不足 1 秒，未保存」「保存失败：本地存储不可用」「已清空所有数据」「已完成」「当前有待办正在计时，请先结束」；确认框「删除这条待办？」「清空所有数据？」；关于「版本 1.0.0」「数据仅保存在本设备浏览器，不上传、不同步。」
- 无障碍：图标按钮必须有 `aria-label`；TabBar 当前项 `aria-current="page"`；弹层 `role="dialog" aria-modal="true"` + Esc 关闭 + 焦点管理；尊重 `prefers-reduced-motion`；正文对比度 ≥ 4.5:1。
- 每个任务结束前 `npm test` 与 `npm run build` 必须通过（有测试的任务跑 `npm test`；完成后统一验证）。
- 不实现非目标：账号、同步、提醒、倒计时、导入导出、深色模式、PWA、跨标签页同步。

## Review Focus

1. 跨午夜/当日边界：记录按 `endAt` 落在本地自然日 `00:00:00.000–23:59:59.999` 判定；23:59:59 结束算当天，次日 00:00 算次日（Task 5 测）。
2. localStorage 损坏/不可写：非法 JSON、错误形状、字段缺失回退默认且不崩溃；`setItem` 抛错时写入返回 `false`、内存状态仍更新（Task 2、Task 6 测）。
3. 运行中刷新恢复与时钟回拨：`running=true` 按墙钟续算（关闭应用时间计入）；`now < startAt` 时已用秒数不得为负；暂停后时钟不递增（Task 4、Task 9 测）。
4. 计时中完成/删除待办与互斥开始：先自动结束并保存（≥1 秒才生成记录）；已有活跃计时时对其他待办发起开始必须被拒绝并提示（Task 6、Task 8 测）。
5. Top 5 + 其他与百分比舍入：同名标题合并；分组 ≤ 5 不出现「其他」；时长相同按标题 `zh-CN` 升序；最大余数法保证百分比合计恰好 100（Task 5、Task 11 测）。

---

### Task 1: 项目骨架、设计令牌与测试环境

**Files:**
- Create: `package.json`、`next.config.ts`、`tsconfig.json`、`postcss.config.mjs`、`vitest.config.ts`、`.gitignore`
- Create: `app/layout.tsx`、`app/globals.css`、`app/page.tsx`、`tests/setup.ts`

**Interfaces:**
- Consumes: 无
- Produces: 可用的 npm 脚本（`dev` / `build` / `test` / `test:watch`）；CSS 令牌工具类（`bg-paper`、`text-ink`、`border-line`、`bg-accent`、`text-on-accent`、`bg-danger`、`font-serif`、`font-sans`、`font-mono` 等）；`@/*` 路径别名；Vitest jsdom 环境（每个测试后自动 `cleanup()` 并清空 `localStorage`）。

- [ ] **Step 1: 初始化仓库与忽略文件**

```bash
git init
```

创建 `.gitignore`：

```gitignore
node_modules/
.next/
out/
coverage/
next-env.d.ts
*.tsbuildinfo
```

- [ ] **Step 2: 创建 `package.json` 并安装依赖**

```json
{
  "name": "focus-zone",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

```bash
npm install next@latest react@latest react-dom@latest lucide-react@latest
npm install -D typescript @types/node @types/react @types/react-dom tailwindcss @tailwindcss/postcss vitest jsdom @vitejs/plugin-react @testing-library/react @testing-library/user-event @testing-library/jest-dom
```

- [ ] **Step 3: 创建构建与测试配置**

`next.config.ts`：

```ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
}

export default nextConfig
```

`postcss.config.mjs`：

```js
export default { plugins: { '@tailwindcss/postcss': {} } }
```

`tsconfig.json`：Next.js 标准的 strict 配置，`jsx: "preserve"`、`moduleResolution: "bundler"`、`paths: { "@/*": ["./*"] }`，`include` 含 `next-env.d.ts`、`**/*.ts`、`**/*.tsx`、`.next/types/**/*.ts`，`exclude` 含 `node_modules`、`out`。

`vitest.config.ts`：

```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: './tests/setup.ts',
    css: false,
  },
  resolve: { alias: { '@': root } },
})
```

`tests/setup.ts`：

```ts
import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

if (typeof window !== 'undefined' && !('PointerEvent' in window)) {
  // jsdom 不提供 PointerEvent，用 MouseEvent 以便指针事件带上 clientX/clientY
  // @ts-expect-error 测试环境 polyfill
  window.PointerEvent = MouseEvent
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
```

- [ ] **Step 4: 写入全局样式令牌与根布局**

`app/globals.css`：`@import "tailwindcss";` + `@theme` 中定义 Global Constraints 列出的 `--color-*` 与三套字体变量（serif：`"Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", Georgia, "Times New Roman", serif`；sans：`-apple-system, BlinkMacSystemFont, "PingFang SC", "HarmonyOS Sans SC", "Noto Sans SC", "Microsoft YaHei", sans-serif`；mono：`ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace`）。基础层：`html` 禁止文字缩放；`body` 使用 paper 底、ink 文字、sans 字体、`min-height: 100dvh`、`overflow-x: hidden`、`touch-action: manipulation`、`overscroll-behavior-y: contain`；`:focus-visible` 为 2px accent 轮廓、offset 2px；`@media (prefers-reduced-motion: reduce)` 将动画与过渡时长压到 0.01ms。

`app/layout.tsx`：

```tsx
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'FocusZone',
  description: '本地优先的极简专注与待办工具',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F7F5EF',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
```

`app/page.tsx`：`'use client'`，`useEffect` 中 `useRouter().replace('/todos')`，渲染 `null`。

- [ ] **Step 5: 验证骨架可构建**

Run: `npm run build`
Expected: 退出码 0，生成 `out/index.html`。

- [ ] **Step 6: 提交**

```bash
git add -A
git commit -m "chore: scaffold Next.js static export, design tokens and test setup"
```

---

### Task 2: 数据类型与 localStorage 封装

**Files:**
- Create: `lib/types.ts`、`lib/storage.ts`
- Test: `tests/lib/storage.test.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  - `lib/types.ts`：`Todo`、`FocusRecord`、`ActiveTimer`（字段与 PRD 第 7 节完全一致）。
  - `lib/storage.ts`：
    - `STORAGE_KEYS = { todos: 'fz_todos', activeTimer: 'fz_active_timer', focusRecords: 'fz_focus_records' } as const`
    - `readTodos(): Todo[]`、`readFocusRecords(): FocusRecord[]`、`readActiveTimer(): ActiveTimer | null`
    - `writeTodos(todos: Todo[]): boolean`、`writeFocusRecords(records: FocusRecord[]): boolean`、`writeActiveTimer(timer: ActiveTimer | null): boolean`（传 `null` 删除该 key）
    - `clearAllData(): void`

- [ ] **Step 1: 写失败的存储测试**

`tests/lib/storage.test.ts` 覆盖以下用例（每个 `it` 一条断言组）：

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  STORAGE_KEYS, readTodos, readFocusRecords, readActiveTimer,
  writeTodos, writeFocusRecords, writeActiveTimer, clearAllData,
} from '@/lib/storage'
import type { Todo, ActiveTimer } from '@/lib/types'

const todo: Todo = { id: 't1', title: '整理周报', createdAt: 1000, completed: false }
const timer: ActiveTimer = { todoId: 't1', title: '整理周报', startAt: 2000, accumulatedSec: 5, running: true }

// beforeEach(() => localStorage.clear())

it('缺失 key 时返回空默认值', () => {
  expect(readTodos()).toEqual([])
  expect(readFocusRecords()).toEqual([])
  expect(readActiveTimer()).toBeNull()
})

it('损坏的 JSON 回退默认值且不抛错', () => {
  localStorage.setItem(STORAGE_KEYS.todos, '{bad')
  expect(readTodos()).toEqual([])
})

it('activeTimer 形状不符时返回 null', () => {
  localStorage.setItem(STORAGE_KEYS.activeTimer, JSON.stringify({ todoId: 't1' }))
  expect(readActiveTimer()).toBeNull()
})

it('写入后可原样读回', () => {
  expect(writeTodos([todo])).toBe(true)
  expect(readTodos()).toEqual([todo])
  writeActiveTimer(timer)
  expect(readActiveTimer()).toEqual(timer)
  expect(writeTodos([todo])).toBe(true)
  writeFocusRecords([{ id: 'r1', todoId: 't1', title: '整理周报', startAt: 1000, endAt: 61000, durationSec: 60 }])
  expect(readFocusRecords()).toHaveLength(1)
})

it('setItem 抛错时写入返回 false', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  expect(writeTodos([todo])).toBe(false)
  expect(writeFocusRecords([])).toBe(false)
  expect(writeActiveTimer(timer)).toBe(false)
})

it('writeActiveTimer(null) 删除 key，clearAllData 清空三个 key', () => {
  writeTodos([todo]); writeActiveTimer(timer); writeFocusRecords([])
  expect(writeActiveTimer(null)).toBe(true)
  expect(localStorage.getItem(STORAGE_KEYS.activeTimer)).toBeNull()
  writeActiveTimer(timer)
  clearAllData()
  expect(localStorage.getItem(STORAGE_KEYS.todos)).toBeNull()
  expect(localStorage.getItem(STORAGE_KEYS.activeTimer)).toBeNull()
  expect(localStorage.getItem(STORAGE_KEYS.focusRecords)).toBeNull()
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/lib/storage.test.ts`
Expected: FAIL（找不到模块 `@/lib/storage`）

- [ ] **Step 3: 实现 `lib/types.ts` 与 `lib/storage.ts`**

实现要点：统一 `parseJson` 捕获 `getItem`/`JSON.parse` 异常；todos 与 records 仅校验 `Array.isArray`；activeTimer 校验 `todoId/title` 为 string、`startAt/accumulatedSec` 为 number、`running` 为 boolean；写入用 `try/catch` 返回布尔；`writeActiveTimer(null)` 与 `clearAllData()` 用 `removeItem`（同样 try/catch）。

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/lib/storage.test.ts`
Expected: PASS（6 个用例）

- [ ] **Step 5: 提交**

```bash
git add lib/types.ts lib/storage.ts tests/lib/storage.test.ts
git commit -m "feat: add domain types and localStorage adapter"
```

---

### Task 3: 时间格式化纯函数

**Files:**
- Create: `lib/format.ts`
- Test: `tests/lib/format.test.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  - `formatClock(totalSec: number): string` → `HH:MM:SS`（补零，小时可超过 99，负数按 0）
  - `formatDuration(totalSec: number): string` → `Xh Ym`（向下截断到分钟，负数按 0）
  - `formatDateTime(ts: number): string` → `12月23日 14:05`
  - `formatDayLabel(ts: number): string` → `12月23日`
  - `formatDateWithWeekday(ts: number): string` → `12月23日 周三`

- [ ] **Step 1: 写失败测试**

`tests/lib/format.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { formatClock, formatDuration, formatDateTime, formatDayLabel, formatDateWithWeekday } from '@/lib/format'

it('formatClock 补齐两位且小时可超过 99', () => {
  expect(formatClock(0)).toBe('00:00:00')
  expect(formatClock(3661)).toBe('01:01:01')
  expect(formatClock(360000)).toBe('100:00:00')
  expect(formatClock(-5)).toBe('00:00:00')
})

it('formatDuration 按 Xh Ym 截断到分钟', () => {
  expect(formatDuration(0)).toBe('0h 0m')
  expect(formatDuration(59)).toBe('0h 0m')
  expect(formatDuration(60)).toBe('0h 1m')
  expect(formatDuration(3661)).toBe('1h 1m')
  expect(formatDuration(45000)).toBe('12h 30m')
})

it('本地日期文案格式', () => {
  const ts = new Date(2026, 11, 23, 14, 5).getTime()
  expect(formatDateTime(ts)).toBe('12月23日 14:05')
  expect(formatDayLabel(ts)).toBe('12月23日')
  expect(formatDateWithWeekday(ts)).toBe('12月23日 周三')
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/lib/format.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 `lib/format.ts`**

用本地日期 getter 手工拼接（不用 `Intl`，避免环境时区/输出差异）；星期表 `['周日','周一','周二','周三','周四','周五','周六']`；先 `Math.max(0, Math.floor(totalSec))` 再换算。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/lib/format.test.ts`
Expected: PASS（3 个用例）

- [ ] **Step 5: 提交**

```bash
git add lib/format.ts tests/lib/format.test.ts
git commit -m "feat: add time formatting helpers"
```

---

### Task 4: 计时纯函数

**Files:**
- Create: `lib/timer.ts`
- Test: `tests/lib/timer.test.ts`

**Interfaces:**
- Consumes: `lib/types.ts` 的 `Todo`、`ActiveTimer`、`FocusRecord`
- Produces:
  - `elapsedSeconds(timer: ActiveTimer, now: number): number`
  - `beginTimer(todo: Pick<Todo, 'id' | 'title'>, now: number): ActiveTimer`
  - `pauseTimer(timer: ActiveTimer, now: number): ActiveTimer`
  - `resumeTimer(timer: ActiveTimer, now: number): ActiveTimer`
  - `finishTimer(timer: ActiveTimer, now: number, id: string): FocusRecord | null`

- [ ] **Step 1: 写失败测试**

`tests/lib/timer.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { elapsedSeconds, beginTimer, pauseTimer, resumeTimer, finishTimer } from '@/lib/timer'
import type { ActiveTimer } from '@/lib/types'

const running: ActiveTimer = { todoId: 't1', title: '整理周报', startAt: 100_000, accumulatedSec: 10, running: true }

it('running 按墙钟续算，paused 停在累计秒数', () => {
  expect(elapsedSeconds(running, 105_500)).toBe(15)
  expect(elapsedSeconds({ ...running, running: false }, 999_999)).toBe(10)
})

it('时钟回拨时不出现负数', () => {
  expect(elapsedSeconds({ ...running, startAt: 200_000 }, 100_000)).toBe(10)
})

it('beginTimer 生成累计为 0 的运行中计时', () => {
  expect(beginTimer({ id: 't1', title: '整理周报' }, 1000)).toEqual({
    todoId: 't1', title: '整理周报', startAt: 1000, accumulatedSec: 0, running: true,
  })
})

it('pause 固化累计秒数，resume 从当前时刻继续', () => {
  const paused = pauseTimer(running, 105_900)
  expect(paused).toEqual({ ...running, accumulatedSec: 15, running: false, startAt: 105_900 })
  expect(resumeTimer(paused, 200_000)).toEqual({ ...running, accumulatedSec: 15, running: true, startAt: 200_000 })
})

it('finishTimer 生成记录：startAt = endAt - durationSec*1000', () => {
  expect(finishTimer(running, 106_000, 'r1')).toEqual({
    id: 'r1', todoId: 't1', title: '整理周报', startAt: 90_000, endAt: 106_000, durationSec: 16,
  })
})

it('暂停状态下结束使用 accumulatedSec；不足 1 秒返回 null', () => {
  expect(finishTimer({ ...running, accumulatedSec: 42, running: false }, 500_000, 'r2')?.durationSec).toBe(42)
  expect(finishTimer({ ...running, startAt: 100_000, accumulatedSec: 0 }, 100_900, 'r3')).toBeNull()
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/lib/timer.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 `lib/timer.ts`**

`elapsedSeconds` 按设计 6.2 公式；`pauseTimer` 对已暂停输入原样返回，`resumeTimer` 对运行中输入原样返回；`finishTimer` 计算 `durationSec`，为 0 返回 `null`，否则生成记录，`startAt = now - durationSec * 1000`。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/lib/timer.test.ts`
Expected: PASS（6 个用例）

- [ ] **Step 5: 提交**

```bash
git add lib/timer.ts tests/lib/timer.test.ts
git commit -m "feat: add pure timer state transitions"
```

---

### Task 5: 统计聚合纯函数

**Files:**
- Create: `lib/stats.ts`
- Test: `tests/lib/stats.test.ts`

**Interfaces:**
- Consumes: `lib/types.ts` 的 `FocusRecord`
- Produces:
  - `type StatsSummary = { totalSec: number; count: number }`
  - `type DistributionSlice = { title: string; durationSec: number; percent: number }`
  - `summarize(records: FocusRecord[]): StatsSummary`
  - `isSameLocalDay(ts: number, ref: number): boolean`
  - `summarizeDay(records: FocusRecord[], now: number): StatsSummary`
  - `largestRemainder(values: number[]): number[]`
  - `aggregateByTitle(records: FocusRecord[], topN = 5): DistributionSlice[]`

- [ ] **Step 1: 写失败测试**

`tests/lib/stats.test.ts`（含测试辅助 `rec(title, durationSec, endAt)` 生成记录）：

```ts
import { describe, it, expect } from 'vitest'
import { summarize, summarizeDay, aggregateByTitle, largestRemainder } from '@/lib/stats'
import type { FocusRecord } from '@/lib/types'

const rec = (title: string, durationSec: number, endAt: number): FocusRecord => ({
  id: `${title}-${endAt}`, todoId: title, title, startAt: endAt - durationSec * 1000, endAt, durationSec,
})

it('summarize 汇总时长与次数', () => {
  expect(summarize([rec('A', 60, 1), rec('B', 120, 2)])).toEqual({ totalSec: 180, count: 2 })
})

it('summarizeDay 按本地自然日与 endAt 判定', () => {
  const today = new Date(2026, 11, 23, 12, 0).getTime()
  const startOfDay = new Date(2026, 11, 23, 0, 0, 0, 0).getTime()
  const endOfDay = new Date(2026, 11, 23, 23, 59, 59, 999).getTime()
  const records = [
    rec('A', 60, startOfDay), rec('B', 30, endOfDay),
    rec('C', 60, startOfDay - 1), rec('D', 60, endOfDay + 1),
  ]
  expect(summarizeDay(records, today)).toEqual({ totalSec: 90, count: 2 })
})

it('aggregateByTitle 按标题合并、降序，超过 5 组归为其他', () => {
  const records = ['a', 'b', 'c', 'd', 'e', 'f'].map((t, i) => rec(t, (6 - i) * 60, 1000 + i))
  records.push(rec('a', 60, 2000))
  const result = aggregateByTitle(records)
  expect(result.map((s) => s.title)).toEqual(['a', 'b', 'c', 'd', 'e', '其他'])
  expect(result.map((s) => s.durationSec)).toEqual([420, 300, 240, 180, 120, 60])
  expect(result.reduce((sum, s) => sum + s.percent, 0)).toBe(100)
})

it('分组数 ≤ 5 不产生其他；时长相同按标题升序；单分类 100%', () => {
  expect(aggregateByTitle([rec('b', 60, 2), rec('a', 60, 1)]).map((s) => s.title)).toEqual(['a', 'b'])
  expect(aggregateByTitle([rec('a', 10, 1), rec('b', 10, 2)]).map((s) => s.title)).toEqual(['a', 'b'])
  expect(aggregateByTitle([rec('a', 10, 1)])).toEqual([{ title: 'a', durationSec: 10, percent: 100 }])
})

it('无记录返回空数组', () => {
  expect(aggregateByTitle([])).toEqual([])
})

it('largestRemainder 保证合计 100', () => {
  expect(largestRemainder([1, 1, 1])).toEqual([34, 33, 33])
  expect(largestRemainder([1, 1, 1, 1, 1, 1])).toEqual([17, 17, 17, 17, 16, 16])
  expect(largestRemainder([0, 0])).toEqual([0, 0])
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/lib/stats.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 `lib/stats.ts`**

`aggregateByTitle`：总时长为 0 返回 `[]`；按 `title` 累加；排序 `durationSec` 降序、并列 `a.title.localeCompare(b.title, 'zh-CN')`；分组数 > `topN` 时取前 `topN` 并把剩余分组求和为 `其他` 置末；百分比用 `largestRemainder` 作用于各分组时长。`largestRemainder`：总和为 0 全 0；否则计算 `value/total*100`，向下取整后按小数部分降序（相同按原索引）补足到 100。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/lib/stats.test.ts`
Expected: PASS（6 个用例）

- [ ] **Step 5: 提交**

```bash
git add lib/stats.ts tests/lib/stats.test.ts
git commit -m "feat: add focus statistics aggregation"
```

---

### Task 6: 模块级 store 与持久化动作

**Files:**
- Create: `lib/store.ts`
- Test: `tests/lib/store.test.ts`

**Interfaces:**
- Consumes: `lib/storage.ts` 全部读写函数；`lib/timer.ts` 的 `beginTimer`、`pauseTimer`、`resumeTimer`、`finishTimer`、`elapsedSeconds`；`lib/types.ts`
- Produces:
  - `type FocusState = { hydrated: boolean; todos: Todo[]; activeTimer: ActiveTimer | null; focusRecords: FocusRecord[] }`
  - `type StartTimerResult = 'started' | 'blocked' | 'storage-error'`
  - `type FinishTimerResult = { record: FocusRecord | null; persisted: boolean }`
  - `type FocusStore = { getState(): FocusState; subscribe(listener: () => void): () => void; hydrate(): void; addTodo(title: string, now?: number): boolean; updateTodoTitle(id: string, title: string): boolean; completeTodo(id: string, now?: number): boolean; deleteTodo(id: string, now?: number): boolean; startTimer(todoId: string, now?: number): StartTimerResult; pauseTimer(now?: number): boolean; resumeTimer(now?: number): boolean; finishTimer(now?: number): FinishTimerResult; clearAll(): boolean }`
  - `createFocusStore(): FocusStore`（测试用独立实例）
  - `focusStore: FocusStore`（全局单例）
  - `useFocusState(): FocusState`（`useSyncExternalStore`，服务端快照固定为 `{ hydrated: false, todos: [], activeTimer: null, focusRecords: [] }`）
  - 文件首行 `'use client'`

行为约定：
- `hydrate()` 从 storage 读取三份数据，todos 按 `createdAt` 降序排列，`hydrated = true`，通知订阅者。
- `addTodo` trim 后按 Unicode 码点校验 1–50 字，非法返回 `false` 且不改状态；新待办插入数组首位；`completed: false`；id 用 `crypto.randomUUID()`，不可用时回退 `${Date.now()}-${随机串}`。
- `updateTodoTitle` 校验同上；若活跃计时属于该待办，同步 `activeTimer.title` 并一并持久化。
- `completeTodo` / `deleteTodo`：待办不存在返回 `false`；若活跃计时属于该待办，先走内部结束逻辑自动保存（≥1 秒才生成记录）；完成置 `completed = true`（保留在数组），删除则移除；返回所有相关写入是否全部成功。
- `startTimer`：已有活跃计时或待办不存在/已完成返回 `'blocked'`；写入成功返回 `'started'`，写入失败返回 `'storage-error'`（内存仍更新）。
- `pauseTimer` / `resumeTimer`：无活跃计时或状态无需变化时返回 `true`；否则持久化结果。
- `finishTimer`：无活跃计时返回 `{ record: null, persisted: true }`；有则计算记录、清除计时（删除 key）、有记录时追加到 `focusRecords`；`persisted` 为两次写入结果之与。
- `clearAll()`：重置内存状态（保留 `hydrated: true`），调用 `clearAllData()`，返回是否成功。
- 所有写入失败都不抛错、不回滚内存状态。

- [ ] **Step 1: 写失败测试**

`tests/lib/store.test.ts`：

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createFocusStore } from '@/lib/store'
import { readFocusRecords, writeTodos, STORAGE_KEYS } from '@/lib/storage'

// beforeEach(() => localStorage.clear())

it('hydrate 读取本地数据并按创建时间倒序', () => {
  writeTodos([
    { id: 'old', title: '旧', createdAt: 100, completed: false },
    { id: 'new', title: '新', createdAt: 200, completed: false },
  ])
  const store = createFocusStore()
  expect(store.getState().hydrated).toBe(false)
  store.hydrate()
  expect(store.getState().hydrated).toBe(true)
  expect(store.getState().todos.map((t) => t.id)).toEqual(['new', 'old'])
})

it('addTodo 去空格、置顶，拒绝空标题与超 50 字', () => {
  const store = createFocusStore(); store.hydrate()
  expect(store.addTodo('  写周报  ', 1000)).toBe(true)
  expect(store.addTodo('读书', 2000)).toBe(true)
  expect(store.getState().todos.map((t) => t.title)).toEqual(['读书', '写周报'])
  expect(store.addTodo('   ', 3000)).toBe(false)
  expect(store.addTodo('字'.repeat(51), 4000)).toBe(false)
  expect(store.getState().todos).toHaveLength(2)
})

it('updateTodoTitle 同步更新活跃计时标题', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('写周报', 1000)
  const id = store.getState().todos[0].id
  store.startTimer(id, 2000)
  expect(store.updateTodoTitle(id, '写日报')).toBe(true)
  expect(store.getState().todos[0].title).toBe('写日报')
  expect(store.getState().activeTimer?.title).toBe('写日报')
})

it('startTimer 互斥：已有活跃计时返回 blocked', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000); store.addTodo('B', 1001)
  const [b, a] = store.getState().todos
  expect(store.startTimer(a.id, 2000)).toBe('started')
  expect(store.startTimer(b.id, 3000)).toBe('blocked')
  expect(store.getState().activeTimer?.todoId).toBe(a.id)
})

it('finishTimer 生成记录并清除计时；不足 1 秒不生成记录', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000)
  const id = store.getState().todos[0].id
  store.startTimer(id, 10_000)
  expect(store.finishTimer(10_000)).toEqual({ record: null, persisted: true })
  expect(store.getState().activeTimer).toBeNull()
  store.startTimer(id, 20_000)
  const result = store.finishTimer(25_000)
  expect(result.record?.durationSec).toBe(5)
  expect(result.persisted).toBe(true)
  expect(readFocusRecords()).toHaveLength(1)
})

it('完成/删除正在计时的待办会先自动保存记录', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000); store.addTodo('B', 1001)
  const [b, a] = store.getState().todos
  store.startTimer(a.id, 10_000)
  expect(store.completeTodo(a.id, 13_000)).toBe(true)
  expect(store.getState().todos.find((t) => t.id === a.id)?.completed).toBe(true)
  expect(store.getState().focusRecords[0]).toMatchObject({ todoId: a.id, durationSec: 3 })
  store.startTimer(b.id, 20_000)
  expect(store.deleteTodo(b.id, 24_000)).toBe(true)
  expect(store.getState().todos.some((t) => t.id === b.id)).toBe(false)
  expect(store.getState().focusRecords).toHaveLength(2)
  expect(store.getState().activeTimer).toBeNull()
})

it('写入失败时返回 false / storage-error，但内存状态仍更新', () => {
  const store = createFocusStore(); store.hydrate()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  expect(store.addTodo('A', 1000)).toBe(false)
  expect(store.getState().todos).toHaveLength(1)
  expect(store.startTimer(store.getState().todos[0].id, 2000)).toBe('storage-error')
  expect(store.getState().activeTimer).not.toBeNull()
})

it('clearAll 清空内存与三个 key', () => {
  const store = createFocusStore(); store.hydrate()
  store.addTodo('A', 1000)
  const id = store.getState().todos[0].id
  store.startTimer(id, 2000)
  expect(store.clearAll()).toBe(true)
  expect(store.getState()).toMatchObject({ todos: [], activeTimer: null, focusRecords: [] })
  expect(localStorage.getItem(STORAGE_KEYS.todos)).toBeNull()
  expect(localStorage.getItem(STORAGE_KEYS.activeTimer)).toBeNull()
  expect(localStorage.getItem(STORAGE_KEYS.focusRecords)).toBeNull()
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/lib/store.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 `lib/store.ts`**

用闭包工厂 `createFocusStore()` 持有 `state`、`listeners`；内部 `setState` 生成新快照并通知；内部 `persistAll` 收集各写入布尔值。全局实例 `export const focusStore = createFocusStore()`；`useFocusState` 用 `useSyncExternalStore(focusStore.subscribe, focusStore.getState, getServerSnapshot)`，其中 `getServerSnapshot` 返回模块级常量空状态。注意导入名冲突：`lib/timer.ts` 的 `beginTimer` 与 store 方法 `startTimer` 同名不冲突，`pauseTimer`/`resumeTimer`/`finishTimer` 在 store 内以别名导入。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/lib/store.test.ts`
Expected: PASS（8 个用例）

- [ ] **Step 5: 提交**

```bash
git add lib/store.ts tests/lib/store.test.ts
git commit -m "feat: add focus store with persistence and hydration"
```

---

### Task 7: 应用外壳、Toast、TabBar 与三页路由

**Files:**
- Create: `components/ui/Toast.tsx`、`components/shell/TabBar.tsx`、`components/shell/AppShell.tsx`
- Create: `app/(main)/layout.tsx`、`app/(main)/todos/page.tsx`、`app/(main)/stats/page.tsx`、`app/(main)/me/page.tsx`
- Test: `tests/components/shell.test.tsx`

**Interfaces:**
- Consumes: `lib/store.ts` 的 `focusStore.hydrate`、`useFocusState`
- Produces:
  - `ToastProvider({ children }): JSX`、`useToast(): { show(message: string): void }`、`ToastViewport(): JSX`
  - `TabBar(): JSX`（三项：待办 `/todos`、统计数据 `/stats`、我的 `/me`；用 `lucide-react` 的 `ListTodo`、`ChartPie`、`UserRound`）
  - `AppShell({ children }): JSX`
  - 路由：`/todos`、`/stats`、`/me`（本任务先渲染简单占位标题，后续任务替换为真实视图）

行为约定：
- Toast：单条替换；3 秒后自动消失；卸载清理定时器；`ToastViewport` 渲染 `role="status" aria-live="polite"`，固定在底部固定区上方（有活跃计时时再上移 72px）。
- TabBar：固定底部，高 60px + `env(safe-area-inset-bottom)`，顶部 1px `line`，`surface` 底；`usePathname()` 去掉尾部斜杠后按 `path === href || path.startsWith(href + '/')` 判定激活；激活项 `aria-current="page"` + `accent` 图标/文字 + 顶部 2px 的 `accent` 短横条；每项最小 44×44，图标 `aria-hidden`。
- AppShell：`'use client'`；`useEffect` 中调用 `focusStore.hydrate()`；外层桌面底 `#EDEAE1`，内层 `max-w-[430px] mx-auto min-h-dvh bg-paper`，内容底部留白 `calc(var(--shell-bottom) + 16px)`；`--shell-bottom` 在无计时时为 `calc(60px + env(safe-area-inset-bottom))`，有计时时再加 72px；渲染 `{children}`、计时中时的 `<TimerBar />`（本任务暂不渲染，Task 9 接入）、`<TabBar />`、`<ToastViewport />`。
- `app/(main)/layout.tsx`（Server Component）：`<ToastProvider><AppShell>{children}</AppShell></ToastProvider>`。

- [ ] **Step 1: 写失败测试**

`tests/components/shell.test.tsx`：

```tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import React from 'react'

vi.mock('next/navigation', () => ({ usePathname: () => '/stats/' }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

import { TabBar } from '@/components/shell/TabBar'
import { ToastProvider, ToastViewport, useToast } from '@/components/ui/Toast'

it('TabBar 三项且当前路径高亮', () => {
  render(<TabBar />)
  const links = screen.getAllByRole('link')
  expect(links).toHaveLength(3)
  expect(screen.getByRole('link', { name: '统计数据' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: '待办' })).not.toHaveAttribute('aria-current')
})

it('Toast 显示后 3 秒自动消失', () => {
  vi.useFakeTimers()
  function Demo() {
    const { show } = useToast()
    return <button onClick={() => show('已保存专注记录')}>go</button>
  }
  render(<ToastProvider><Demo /><ToastViewport /></ToastProvider>)
  fireEvent.click(screen.getByRole('button', { name: 'go' }))
  expect(screen.getByRole('status')).toHaveTextContent('已保存专注记录')
  act(() => { vi.advanceTimersByTime(3000) })
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  vi.useRealTimers()
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/components/shell.test.tsx`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 Toast、TabBar、AppShell 与占位页面**

按 Interfaces 与行为约定实现；占位页面示例：`app/(main)/todos/page.tsx` 渲染 `<h1 className="font-serif text-[22px] font-semibold">待办</h1>` 等标题区，后续任务替换为真实视图。

- [ ] **Step 4: 运行测试与构建确认通过**

Run: `npx vitest run tests/components/shell.test.tsx`
Expected: PASS（2 个用例）

Run: `npm run build`
Expected: 退出码 0；`out/todos/index.html`、`out/stats/index.html`、`out/me/index.html` 均存在。

- [ ] **Step 5: 提交**

```bash
git add app components tests/components/shell.test.tsx
git commit -m "feat: add app shell, toast, tab bar and routes"
```

---

### Task 8: 待办 CRUD（弹层、确认框、列表行）

**Files:**
- Create: `components/ui/Sheet.tsx`、`components/ui/ConfirmDialog.tsx`
- Create: `components/todos/TodosView.tsx`、`components/todos/TodoItem.tsx`、`components/todos/TodoSheet.tsx`、`components/todos/ActionSheet.tsx`
- Modify: `app/(main)/todos/page.tsx`
- Test: `tests/components/todos.test.tsx`

**Interfaces:**
- Consumes: `lucide-react`（`Plus`、`MoreHorizontal`、`CheckCircle2`、`Pencil`、`Trash2`、`Play`、`X`）；`lib/store.ts` 的 `focusStore` 与 `useFocusState`；`lib/format.ts` 的 `formatDateTime`、`formatDuration`、`formatDateWithWeekday`；`lib/stats.ts` 的 `summarize`；`components/ui/Toast.tsx` 的 `useToast`
- Produces:
  - `Sheet({ open, title, onClose, children }): JSX` — `open=false` 返回 `null`；底部抽屉：遮罩 + `role="dialog" aria-modal="true" aria-labelledby`（`useId`）；打开时聚焦 `[data-autofocus]` 或首个可聚焦元素，关闭后焦点回到打开前元素；Esc 关闭；Tab 在面板内循环；遮罩点击关闭。
  - `ConfirmDialog({ open, title, description, confirmLabel, cancelLabel = '取消', destructive = false, onConfirm, onCancel }): JSX` — 居中弹层，初始聚焦取消按钮，Esc/遮罩触发 `onCancel`；确认按钮在 `destructive` 时用 danger 样式。
  - `TodoSheet({ open, mode, initialTitle, onSave, onClose }): JSX` — `mode: 'create' | 'edit'`；标题「新建待办 / 编辑待办」；字段标签「标题」；占位「要专注做什么？」；`maxLength={50}`；计数按 `[...value].length` 显示 `n/50`；提交时 trim 校验：空 → `请输入待办标题`，码点 > 50 → `标题不超过 50 字`（`role="alert"`）；通过后调用 `onSave(trimmed)`；每次打开重置输入。
  - `ActionSheet({ open, title, onEdit, onComplete, onDelete, onClose }): JSX` — `Sheet` 内纵向操作按钮：完成、编辑、删除（danger）、取消，每项最小高度 44px。
  - `TodoItem({ todo, accumulatedSec, timerState, onEdit, onStart, onComplete, onDelete }): JSX` — `timerState: 'none' | 'own' | 'other'`；行内容：
    - 主体：`<button type="button" onClick={onEdit}>` 包含标题（16px）、`创建于 {formatDateTime(createdAt)}`、`累计 {formatDuration(accumulatedSec)}`（`accumulatedSec > 0` 才显示）。
    - 右侧操作：`开始专注` 按钮（`own` → 原生 `disabled` 文案「计时中」；`other` → `aria-disabled="true"` 弱化样式、点击仍调用 `onStart`；`none` → 正常样式）；`⋯` 图标按钮 `aria-label="更多操作"` 打开 `ActionSheet`。
    - 行与行之间 1px `line` 发丝线，最小高度 ≥ 64px，所有按钮 ≥ 44×44。
  - `TodosView(): JSX` — 页头：`<h1>待办</h1>`（serif 22px）+ `formatDateWithWeekday(Date.now())`（13px `ink-muted`）+ 右上角 `+` 按钮 `aria-label="新增待办"`（44×44）；`hydrated === false` 时渲染中性占位（不做空状态）；列表取 `todos.filter((t) => !t.completed)`；空列表展示 PRD 空状态文案 + 按钮「新建待办」；组装 `TodoSheet`、`ConfirmDialog`（删除确认，标题「删除这条待办？」，说明「删除后无法恢复，相关专注记录会保留。」）。

行为约定（TodosView 处理函数）：
- 开始：`focusStore.startTimer(todo.id)`；`'blocked'` → Toast「当前有待办正在计时，请先结束」；`'storage-error'` → Toast「保存失败：本地存储不可用」；`'started'` 不提示。
- 完成：`focusStore.completeTodo(todo.id)`；成功 Toast「已完成」，失败 Toast「保存失败：本地存储不可用」。
- 删除：ActionSheet 点删除 → 关闭菜单并打开确认框；确认后 `focusStore.deleteTodo(todo.id)`；失败 Toast 存储错误。
- 新增/编辑保存：调用 `addTodo` / `updateTodoTitle`，失败 Toast 存储错误，成功后关闭弹层。

- [ ] **Step 1: 写失败测试**

`tests/components/todos.test.tsx`（两个辅助函数：`seed()` 通过 `focusStore.addTodo` 准备数据；`renderView()` 用 `ToastProvider` 包裹 `TodosView` 与 `ToastViewport`）：

```tsx
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { ToastProvider, ToastViewport } from '@/components/ui/Toast'
import { TodosView } from '@/components/todos/TodosView'
import { focusStore } from '@/lib/store'

function renderView() {
  return render(<ToastProvider><TodosView /><ToastViewport /></ToastProvider>)
}
beforeEach(() => { localStorage.clear(); focusStore.clearAll() })

it('空状态展示 PRD 文案与新建按钮', () => {
  renderView()
  expect(screen.getByText('当前没有待办，点击右上角 + 创建一个吧')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '新建待办' })).toBeInTheDocument()
})

it('新增待办：空标题报错，合法标题保存并出现在列表与 localStorage', () => {
  renderView()
  fireEvent.click(screen.getByRole('button', { name: '新建待办' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
  expect(within(dialog).getByRole('alert')).toHaveTextContent('请输入待办标题')
  fireEvent.change(within(dialog).getByLabelText('标题'), { target: { value: '整理周报' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /整理周报/ })).toBeInTheDocument()
  expect(JSON.parse(localStorage.getItem('fz_todos') ?? '[]')).toHaveLength(1)
})

it('点击待办行编辑标题，超 50 字报错', () => {
  focusStore.addTodo('旧标题', 1000)
  renderView()
  fireEvent.click(screen.getByRole('button', { name: /旧标题/ }))
  const dialog = screen.getByRole('dialog')
  const input = within(dialog).getByLabelText('标题')
  expect(input).toHaveValue('旧标题')
  fireEvent.change(input, { target: { value: '字'.repeat(51) } })
  fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
  expect(within(dialog).getByRole('alert')).toHaveTextContent('标题不超过 50 字')
  fireEvent.change(input, { target: { value: '新标题' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
  expect(screen.getByRole('button', { name: /新标题/ })).toBeInTheDocument()
})

it('完成与删除：删除需二次确认，取消保留', () => {
  focusStore.addTodo('任务A', 1000)
  focusStore.addTodo('任务B', 1001)
  renderView()
  // 完成
  fireEvent.click(screen.getAllByRole('button', { name: '更多操作' })[0])
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '完成' }))
  expect(screen.queryByRole('button', { name: /任务B/ })).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('已完成')
  // 删除取消
  fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '删除' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '取消' }))
  expect(screen.getByRole('button', { name: /任务A/ })).toBeInTheDocument()
  // 删除确认
  fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '删除' }))
  const confirm = screen.getByRole('dialog')
  expect(within(confirm).getByText('删除这条待办？')).toBeInTheDocument()
  fireEvent.click(within(confirm).getByRole('button', { name: '删除' }))
  expect(screen.queryByRole('button', { name: /任务A/ })).not.toBeInTheDocument()
})

it('计时互斥：本人显示计时中，他人 aria-disabled 且点击提示', () => {
  focusStore.addTodo('任务A', 1000)
  focusStore.addTodo('任务B', 1001)
  const todos = focusStore.getState().todos
  focusStore.startTimer(todos[0].id, 2000)
  renderView()
  expect(screen.getByRole('button', { name: '计时中' })).toBeDisabled()
  const other = screen.getByRole('button', { name: '开始专注' })
  expect(other).toHaveAttribute('aria-disabled', 'true')
  fireEvent.click(other)
  expect(screen.getByRole('status')).toHaveTextContent('当前有待办正在计时，请先结束')
  expect(focusStore.getState().activeTimer?.todoId).toBe(todos[0].id)
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/components/todos.test.tsx`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 Sheet、ConfirmDialog、TodoSheet、ActionSheet、TodoItem、TodosView 并接入页面**

按 Interfaces 与行为约定实现；`app/(main)/todos/page.tsx` 改为渲染 `<TodosView />`。样式使用设计令牌（可见标签、16px 输入框、44px 按钮、底部抽屉 14px 顶圆角与安全区留白）。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/components/todos.test.tsx`
Expected: PASS（5 个用例）

- [ ] **Step 5: 提交**

```bash
git add components app tests/components/todos.test.tsx
git commit -m "feat: add todo CRUD with sheets and confirmation dialog"
```

---

### Task 9: 正向计时条与实时刷新

**Files:**
- Create: `components/shell/TimerBar.tsx`
- Modify: `components/shell/AppShell.tsx`（有 `activeTimer` 时渲染 `<TimerBar />`）
- Test: `tests/components/timer.test.tsx`

**Interfaces:**
- Consumes: `lib/store.ts` 的 `focusStore`、`useFocusState`；`lib/timer.ts` 的 `elapsedSeconds`；`lib/format.ts` 的 `formatClock`；`components/ui/Toast.tsx` 的 `useToast`；`lucide-react` 的 `Pause`、`Play`
- Produces: `TimerBar(): JSX | null` — `activeTimer` 为空返回 `null`；固定在 TabBar 上方（`bottom: calc(60px + env(safe-area-inset-bottom))`，高 72px，`max-w-[430px]` 居中，顶部 1px `line` 与 `surface` 底）：左侧状态点（运行中呼吸，暂停静止）+ 标题（截断）+ 计时数字（`role="timer"`，等宽 24px，`aria-label="已专注时长"`）+ 状态文字（专注中 / 已暂停）；右侧按钮：暂停或继续（`Pause`/`Play` 图标 + 文字，44px 高）、结束并保存（`accent` 实底）。

行为约定：
- 仅 `activeTimer.running === true` 时启动 500ms `setInterval` 更新本地 `now`（`Date.now()`），暂停/停止或卸载时清除；暂停时不启动定时器。
- 暂停：`focusStore.pauseTimer()` 返回 `false` → Toast 存储错误。
- 继续：`focusStore.resumeTimer()` 返回 `false` → Toast 存储错误。
- 结束并保存：`const { record, persisted } = focusStore.finishTimer()`；`!persisted` → Toast「保存失败：本地存储不可用」；否则 `record` 存在 → Toast「已保存专注记录」；否则 Toast「专注时长不足 1 秒，未保存」。

- [ ] **Step 1: 写失败测试**

`tests/components/timer.test.tsx`（用 `vi.useFakeTimers()` + `vi.setSystemTime`，交互用 `fireEvent`）：

```tsx
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { ToastProvider, ToastViewport } from '@/components/ui/Toast'
import { TimerBar } from '@/components/shell/TimerBar'
import { focusStore } from '@/lib/store'

function renderBar() {
  return render(<ToastProvider><TimerBar /><ToastViewport /></ToastProvider>)
}
beforeEach(() => { localStorage.clear(); focusStore.clearAll(); vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 23, 10, 0, 0)) })
afterEach(() => { vi.useRealTimers() })

function startTodo(title = '整理周报') {
  focusStore.addTodo(title, Date.now() - 1000)
  const id = focusStore.getState().todos[0].id
  focusStore.startTimer(id)
  return id
}

it('运行中每 500ms 按墙钟刷新，显示标题与 HH:MM:SS', () => {
  startTodo()
  renderBar()
  expect(screen.getByRole('timer')).toHaveTextContent('00:00:00')
  expect(screen.getByText('整理周报')).toBeInTheDocument()
  act(() => { vi.advanceTimersByTime(65_000) })
  expect(screen.getByRole('timer')).toHaveTextContent('00:01:05')
})

it('暂停后计时冻结，继续后从当前时刻续算', () => {
  startTodo()
  renderBar()
  act(() => { vi.advanceTimersByTime(10_000) })
  fireEvent.click(screen.getByRole('button', { name: '暂停' }))
  expect(focusStore.getState().activeTimer).toMatchObject({ running: false, accumulatedSec: 10 })
  expect(screen.getByText('已暂停')).toBeInTheDocument()
  act(() => { vi.advanceTimersByTime(30_000) })
  expect(screen.getByRole('timer')).toHaveTextContent('00:00:10')
  fireEvent.click(screen.getByRole('button', { name: '继续' }))
  act(() => { vi.advanceTimersByTime(5_000) })
  expect(screen.getByRole('timer')).toHaveTextContent('00:00:15')
})

it('结束并保存生成记录并移除计时条', () => {
  const id = startTodo()
  renderBar()
  act(() => { vi.advanceTimersByTime(12_000) })
  fireEvent.click(screen.getByRole('button', { name: '结束并保存' }))
  expect(focusStore.getState().activeTimer).toBeNull()
  expect(focusStore.getState().focusRecords[0]).toMatchObject({ todoId: id, durationSec: 12 })
  expect(screen.getByRole('status')).toHaveTextContent('已保存专注记录')
  expect(screen.queryByRole('timer')).not.toBeInTheDocument()
})

it('不足 1 秒结束不保存记录并提示', () => {
  startTodo()
  renderBar()
  fireEvent.click(screen.getByRole('button', { name: '结束并保存' }))
  expect(focusStore.getState().focusRecords).toHaveLength(0)
  expect(screen.getByRole('status')).toHaveTextContent('专注时长不足 1 秒，未保存')
})

it('刷新恢复：从持久化的运行中计时续算', () => {
  const t0 = Date.now()
  localStorage.setItem('fz_active_timer', JSON.stringify({ todoId: 't1', title: '整理周报', startAt: t0 - 120_000, accumulatedSec: 0, running: true }))
  focusStore.hydrate()
  renderBar()
  expect(screen.getByRole('timer')).toHaveTextContent('00:02:00')
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/components/timer.test.tsx`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 TimerBar 并接入 AppShell**

按 Interfaces 与行为约定实现；确保状态点呼吸动画在 reduced-motion 下由全局样式关闭；按钮与文字对比度达标。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/components/timer.test.tsx`
Expected: PASS（5 个用例）

- [ ] **Step 5: 提交**

```bash
git add components/shell tests/components/timer.test.tsx
git commit -m "feat: add live timer bar with pause, resume and save"
```

---

### Task 10: 左滑与长按操作手势

**Files:**
- Create: `lib/gesture.ts`
- Modify: `components/todos/TodoItem.tsx`
- Test: `tests/lib/gesture.test.ts`、`tests/components/todos.test.tsx`（追加用例）

**Interfaces:**
- Consumes: `lib/gesture.ts`
- Produces:
  - `decideSwipe(startX: number, startY: number, endX: number, endY: number, threshold = 40): 'open' | 'close' | 'none'` — 纵向位移绝对值大于横向位移时返回 `'none'`；`dx <= -threshold` → `'open'`；`dx >= threshold` → `'close'`；其余 `'none'`。
  - `TodoItem` 追加行为：行容器 `relative overflow-hidden`；右后方绝对定位两个 72px 宽按钮「完成」「删除」（删除 danger 样式），前景层（`data-testid="todo-row-foreground"`）左滑打开时 `style.transform = 'translateX(-144px)'` 并带 `transition-transform duration-200`；指针事件：`pointerdown` 记录起点并启动 500ms 长按计时器（打开 `ActionSheet` 且标记抑制点击）；移动超过 10px 取消长按；`pointerup` 用 `decideSwipe` 决定开/关；滑动或长按后的 `click` 被抑制，不触发编辑；行内按钮点击用 `stopPropagation` 不影响手势判定。

- [ ] **Step 1: 写失败测试**

`tests/lib/gesture.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { decideSwipe } from '@/lib/gesture'

it('左滑超过阈值打开，右滑超过阈值关闭', () => {
  expect(decideSwipe(200, 100, 140, 102)).toBe('open')
  expect(decideSwipe(100, 100, 150, 98)).toBe('close')
})

it('位移不足或纵向主导时不做处理', () => {
  expect(decideSwipe(200, 100, 180, 100)).toBe('none')
  expect(decideSwipe(200, 100, 150, 160)).toBe('none')
  expect(decideSwipe(200, 100, 160, 100)).toBe('none')
})
```

`tests/components/todos.test.tsx` 追加（`vi.useFakeTimers()` 用于长按）：

```tsx
it('长按行内容 500ms 打开操作菜单，且不触发编辑', () => {
  vi.useFakeTimers()
  focusStore.addTodo('长按任务', 1000)
  renderView()
  const row = screen.getByRole('button', { name: /长按任务/ })
  fireEvent.pointerDown(row, { clientX: 200, clientY: 100 })
  act(() => { vi.advanceTimersByTime(500) })
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '保存' })).not.toBeInTheDocument()
  fireEvent.pointerUp(row, { clientX: 200, clientY: 100 })
  vi.useRealTimers()
})

it('左滑露出操作区并可点击删除进入确认', () => {
  focusStore.addTodo('滑动任务', 1000)
  renderView()
  const row = screen.getByRole('button', { name: /滑动任务/ })
  fireEvent.pointerDown(row, { clientX: 220, clientY: 100 })
  fireEvent.pointerMove(row, { clientX: 150, clientY: 102 })
  fireEvent.pointerUp(row, { clientX: 150, clientY: 102 })
  expect(screen.getByTestId('todo-row-foreground')).toHaveStyle({ transform: 'translateX(-144px)' })
  fireEvent.click(screen.getByRole('button', { name: '删除' }))
  expect(screen.getByRole('dialog')).toHaveTextContent('删除这条待办？')
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/lib/gesture.test.ts tests/components/todos.test.tsx`
Expected: FAIL（`@/lib/gesture` 不存在、无 `todo-row-foreground`）

- [ ] **Step 3: 实现 `lib/gesture.ts` 与 TodoItem 手势**

注意：长按计时器在 `pointerup`/`pointercancel`/`pointermove` 超阈值/组件卸载时清理；`pointermove` 记录最新坐标用于 `pointerup` 判定；手指纵向滚动时不拦截页面滚动（仅当水平位移主导时才 `preventDefault` 或设置打开状态）。已完成/删除后的 ActionSheet 与 ConfirmDialog 逻辑复用 Task 8。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/lib/gesture.test.ts tests/components/todos.test.tsx`
Expected: PASS（新增 4 个用例 + 原有 5 个用例）

- [ ] **Step 5: 提交**

```bash
git add lib/gesture.ts components/todos/TodoItem.tsx tests/lib/gesture.test.ts tests/components/todos.test.tsx
git commit -m "feat: add swipe and long-press actions for todos"
```

---

### Task 11: 统计页与环形分布图

**Files:**
- Create: `components/stats/DonutChart.tsx`、`components/stats/StatsView.tsx`
- Modify: `app/(main)/stats/page.tsx`
- Test: `tests/components/stats.test.tsx`

**Interfaces:**
- Consumes: `lib/store.ts` 的 `useFocusState`；`lib/stats.ts` 的 `summarize`、`summarizeDay`、`aggregateByTitle`；`lib/format.ts` 的 `formatDuration`、`formatDayLabel`、`formatDateWithWeekday`；`next/link`
- Produces:
  - `CHART_COLORS: readonly string[]`（6 个设计色，顺序固定）
  - `DonutChart({ slices }: { slices: DistributionSlice[] }): JSX` — 纯 SVG 环形图：`role="img"`，`aria-label` 为「专注时长分布：{标题} {百分比}%、…」摘要；`viewBox="0 0 160 160"`、`r=56`、`strokeWidth=20`，每片用 `<circle>` 的 `stroke-dasharray`/`stroke-dashoffset` 绘制（`fill="none"`，从 -90° 开始），单分类占满整圈；中心显示「总时长」与 `formatDuration(Σ durationSec)`；容器宽度约 160–180px，与图例并排（窄屏可换行）；首次绘制使用 320ms 过渡（reduced-motion 由全局样式关闭）。
  - `StatsView(): JSX` — 页头 `<h1>统计数据</h1>` + `formatDateWithWeekday(Date.now())`；`hydrated === false` 时中性占位；三个 `region`：
    1. `aria-labelledby` 指向「累计专注」：显示 `formatDuration(total.totalSec)`（serif 36px `tabular-nums`）+「共 {count} 次」。
    2. `aria-labelledby` 指向「今日专注」：右上角 `formatDayLabel(now)`，显示 `formatDuration(today.totalSec)` +「今天 {count} 次」。
    3. `aria-labelledby` 指向「专注时长分布」：有记录时渲染 `DonutChart` + `<ul>` 图例（每项：色点、标题截断、`formatDuration(durationSec)`、`{percent}%`，百分比元素带 `data-testid="legend-percent"`）；无记录时显示「暂无专注记录」+ 链接按钮「去待办开始专注」（`Link href="/todos"`）。
  - 卡片样式：`surface` 底 + 1px `line` 边框 + 4px 圆角 + 16px 内边距，无阴影。

- [ ] **Step 1: 写失败测试**

`tests/components/stats.test.tsx`（mock `next/link` 为普通 `<a>`；用 fake timers 固定 `now = new Date(2026, 11, 23, 12, 0, 0)`；记录用 `focusStore` 写入或直接 `localStorage` + `focusStore.hydrate()`）：

```tsx
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import React from 'react'

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

import { StatsView } from '@/components/stats/StatsView'
import { focusStore } from '@/lib/store'
import { writeFocusRecords } from '@/lib/storage'
import type { FocusRecord } from '@/lib/types'

const rec = (title: string, durationSec: number, endAt: number): FocusRecord => ({
  id: `${title}-${endAt}`, todoId: title, title, startAt: endAt - durationSec * 1000, endAt, durationSec,
})
function seed(records: FocusRecord[]) {
  writeFocusRecords(records)
  focusStore.hydrate()
}
beforeEach(() => { localStorage.clear(); focusStore.clearAll(); vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 23, 12, 0, 0)) })
afterEach(() => { vi.useRealTimers() })

it('无记录时显示 0h 0m 与空状态引导', () => {
  render(<StatsView />)
  expect(within(screen.getByRole('region', { name: '累计专注' })).getByText('0h 0m')).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: '今日专注' })).getByText('0h 0m')).toBeInTheDocument()
  expect(screen.getByText('暂无专注记录')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '去待办开始专注' })).toHaveAttribute('href', '/todos')
})

it('累计/今日卡片与图例按口径计算', () => {
  const todayMorning = new Date(2026, 11, 23, 10, 0).getTime()
  const yesterday = new Date(2026, 11, 22, 10, 0).getTime()
  seed([
    rec('整理周报', 3600, todayMorning),
    rec('阅读', 1800, todayMorning),
    rec('整理周报', 1800, yesterday),
  ])
  render(<StatsView />)
  const total = screen.getByRole('region', { name: '累计专注' })
  const today = screen.getByRole('region', { name: '今日专注' })
  expect(within(total).getByText('2h 0m')).toBeInTheDocument()
  expect(within(total).getByText('共 3 次')).toBeInTheDocument()
  expect(within(today).getByText('1h 30m')).toBeInTheDocument()
  expect(within(today).getByText('今天 2 次')).toBeInTheDocument()
  const dist = screen.getByRole('region', { name: '专注时长分布' })
  expect(within(dist).getByText('整理周报')).toBeInTheDocument()
  expect(within(dist).getByText('75%')).toBeInTheDocument()
  expect(within(dist).getByText('25%')).toBeInTheDocument()
  expect(within(dist).getByRole('img', { name: /整理周报 75%/ })).toBeInTheDocument()
})

it('超过 5 个分组时图例出现「其他」且百分比合计 100', () => {
  const today = new Date(2026, 11, 23, 9, 0).getTime()
  seed(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((t, i) => rec(t, (7 - i) * 60, today + i)))
  render(<StatsView />)
  const dist = screen.getByRole('region', { name: '专注时长分布' })
  expect(within(dist).getByText('其他')).toBeInTheDocument()
  const percents = within(dist).getAllByTestId('legend-percent').map((el) => Number(el.textContent?.replace('%', '')))
  expect(percents).toHaveLength(6)
  expect(percents.reduce((a, b) => a + b, 0)).toBe(100)
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/components/stats.test.tsx`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 DonutChart、StatsView 并接入页面**

`app/(main)/stats/page.tsx` 渲染 `<StatsView />`。图例百分比元素文本恰为 `${percent}%`，确保测试可定位；`aria-label` 用中文顿号/逗号连接各切片摘要。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/components/stats.test.tsx`
Expected: PASS（3 个用例）

- [ ] **Step 5: 提交**

```bash
git add components/stats app/'(main)'/stats tests/components/stats.test.tsx
git commit -m "feat: add statistics page with donut chart and legend"
```

---

### Task 12: 我的页与清空数据

**Files:**
- Create: `components/me/MeView.tsx`
- Modify: `app/(main)/me/page.tsx`
- Test: `tests/components/me.test.tsx`

**Interfaces:**
- Consumes: `lib/store.ts` 的 `focusStore`、`useFocusState`；`components/ui/ConfirmDialog.tsx`；`components/ui/Toast.tsx` 的 `useToast`；`lucide-react` 的 `Trash2`
- Produces: `MeView(): JSX` — 页头 `<h1>我的</h1>`；三个 `region`：
  1. 「本地数据概况」：待办数量 = `todos.filter((t) => !t.completed).length`，展示为「待办 / N 条」；专注记录数量 = `focusRecords.length`，展示为「专注记录 / N 条」；`dd` 分别带 `data-testid="todo-count"`、`data-testid="record-count"`。
  2. 清空操作：按钮「清空所有数据」（danger 文字/描边样式，≥44px 高）打开 `ConfirmDialog`：标题「清空所有数据？」，说明「将删除全部待办、专注记录和正在进行的计时，且无法恢复。」，确认文案「清空」；确认后 `const ok = focusStore.clearAll()`，成功 Toast「已清空所有数据」，失败 Toast「保存失败：本地存储不可用」；取消不改变数据。
  3. 「关于 FocusZone」：版本号「版本 1.0.0」与说明「数据仅保存在本设备浏览器，不上传、不同步。」。

- [ ] **Step 1: 写失败测试**

`tests/components/me.test.tsx`：

```tsx
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { ToastProvider, ToastViewport } from '@/components/ui/Toast'
import { MeView } from '@/components/me/MeView'
import { focusStore } from '@/lib/store'
import { writeFocusRecords, writeActiveTimer } from '@/lib/storage'

function renderView() {
  return render(<ToastProvider><MeView /><ToastViewport /></ToastProvider>)
}
beforeEach(() => { localStorage.clear(); focusStore.clearAll() })

it('数据概况只统计未完成待办与全部专注记录', () => {
  focusStore.addTodo('A', 1000); focusStore.addTodo('B', 1001)
  const [b] = focusStore.getState().todos
  focusStore.completeTodo(b.id, 1002)
  writeFocusRecords([{ id: 'r1', todoId: 't1', title: 'A', startAt: 0, endAt: 60000, durationSec: 60 }])
  focusStore.hydrate()
  renderView()
  expect(screen.getByTestId('todo-count')).toHaveTextContent('1 条')
  expect(screen.getByTestId('record-count')).toHaveTextContent('1 条')
})

it('清空数据需二次确认：取消保留，确认后清空并提示', () => {
  focusStore.addTodo('A', 1000)
  writeFocusRecords([{ id: 'r1', todoId: 't1', title: 'A', startAt: 0, endAt: 60000, durationSec: 60 }])
  writeActiveTimer({ todoId: 't1', title: 'A', startAt: 1000, accumulatedSec: 0, running: true })
  focusStore.hydrate()
  renderView()
  fireEvent.click(screen.getByRole('button', { name: '清空所有数据' }))
  let dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText('清空所有数据？')).toBeInTheDocument()
  fireEvent.click(within(dialog).getByRole('button', { name: '取消' }))
  expect(focusStore.getState().todos).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: '清空所有数据' }))
  dialog = screen.getByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name: '清空' }))
  expect(screen.getByRole('status')).toHaveTextContent('已清空所有数据')
  expect(screen.getByTestId('todo-count')).toHaveTextContent('0 条')
  expect(screen.getByTestId('record-count')).toHaveTextContent('0 条')
  expect(localStorage.getItem('fz_todos')).toBeNull()
  expect(localStorage.getItem('fz_active_timer')).toBeNull()
  expect(localStorage.getItem('fz_focus_records')).toBeNull()
})

it('关于区块展示版本与本地优先说明', () => {
  renderView()
  expect(screen.getByText('版本 1.0.0')).toBeInTheDocument()
  expect(screen.getByText('数据仅保存在本设备浏览器，不上传、不同步。')).toBeInTheDocument()
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/components/me.test.tsx`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 MeView 并接入页面**

`app/(main)/me/page.tsx` 渲染 `<MeView />`。注意：`focusStore.hydrate()` 在测试里手动调用后，组件通过 `useFocusState` 读取最新状态。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/components/me.test.tsx`
Expected: PASS（3 个用例）

- [ ] **Step 5: 提交**

```bash
git add components/me app/'(main)'/me tests/components/me.test.tsx
git commit -m "feat: add profile page with data overview and clear-all flow"
```

---

### Task 13: 移动端打磨与最终验收

**Files:**
- Modify: 视审计结果微调 `app/globals.css`、`components/shell/*`、`components/todos/*`、`components/stats/*`、`components/me/*`
- Create: 无（不新增文档）

**Interfaces:**
- Consumes: 前 12 个任务的全部产出
- Produces: 可通过验收的最终应用

- [ ] **Step 1: 逐项审计**

对照 Global Constraints 与设计文档 5.3–5.6 检查并修正：
1. 所有 `<button>`/`<a>` 命中区 ≥ 44×44px，相邻间距 ≥ 8px；图标按钮有 `aria-label`；输入框字号 16px。
2. 底部固定元素（TabBar、TimerBar、Toast）不与内容/安全区重叠；`--shell-bottom` 在计时条出现/消失时正确切换。
3. 375px 与 430px 宽度下无横向滚动；`max-w-[430px]` 居中；桌面列外为 `#EDEAE1`。
4. 所有动效在 `prefers-reduced-motion: reduce` 下关闭；仅动画 `transform`/`opacity`。
5. 对照文案表逐条核对界面文案与 Toast/确认框文字。
6. 图标全部来自 lucide-react，无 emoji 图标。

- [ ] **Step 2: 运行全部测试与构建**

Run: `npm test`
Expected: 所有测试文件 PASS（storage 6、format 3、timer 6、stats 6、store 8、shell 2、todos 7、timer UI 5、gesture 2、stats UI 3、me 3）。

Run: `npm run build`
Expected: 退出码 0；`out/index.html`、`out/todos/index.html`、`out/stats/index.html`、`out/me/index.html` 均存在；构建日志无网络请求相关报错。

- [ ] **Step 3: 人工验收清单（浏览器移动视口）**

Run: `npx serve out -l 3000`（或 `python -m http.server 3000 -d out`），在浏览器 DevTools 中依次以 375×812 与 430×932 视口验证：
1. 打开 `/` 落到 `/todos/`；底部三项 Tab 切换正常、当前项高亮；无横向滚动。
2. 新增、编辑、完成、删除待办（含二次确认、取消），刷新页面数据不丢失。
3. 点击「开始专注」：计时条出现并每秒刷新；暂停/继续正确；刷新页面后计时按墙钟恢复；结束并保存生成记录并 Toast。
4. 计时中其他待办「开始专注」弱化且点击只提示；不足 1 秒结束提示未保存。
5. 统计页：累计/今日卡片即时更新；饼图 Top 5 + 其他、图例占比合计 100%；无记录显示空状态与引导。
6. 我的页：数量正确；清空数据二次确认后三个 key 清空、计时条消失。
7. DevTools Network 面板：加载与全部交互期间无任何第三方/远程请求；切到 Offline 后前述功能仍可用（静态资源已加载的前提下）。
8. 键盘 Tab 可遍历所有操作；Esc 关闭弹层；模拟 `prefers-reduced-motion: reduce` 后无动画；文字对比清晰。

记录不符合项并修复后重复 Step 1–3。

- [ ] **Step 4: 提交**

```bash
git add -A
git commit -m "chore: polish mobile layout, accessibility and final verification"
```
