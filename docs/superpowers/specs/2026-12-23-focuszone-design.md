# FocusZone 设计文档

日期：2026-12-23
状态：待批准
来源：`PRD.md`（精简版）

## 1. 意图与背景

FocusZone 是手机上的「专注手账」：打开即记待办，点一下开始正向计时，结束时自动沉淀一条专注记录；统计页把时间还给用户——一眼看清今天、累计投入了多少专注时间，以及时间花在了哪些事上。本地优先、无账号、无网络、数据只留在当前浏览器。

PRD 已经把功能、数据模型、验收标准写得很具体。这份文档解决 PRD 没覆盖的三类问题：**长什么样**（视觉与交互）、**怎么组织代码**（架构与职责边界）、**边界情况怎么办**（计时、统计、存储的精确规则）。

## 2. 目标、非目标与反目标

**目标**：完整满足 PRD 第 9 节 7 条验收标准；在 375–430px 宽度上像原生应用一样顺手；离线零网络依赖；核心逻辑可自动化验证。

**非目标**（本期不做）：账号与云同步、数据导入导出、提醒通知、番茄钟倒计时、多活跃计时、历史记录列表页、标签/子任务/拖拽排序、深色模式、PWA Service Worker、多语言、跨标签页实时同步。

**反目标**（做了就算失败）：
- 引入图表库、UI 组件库或在线字体，导致包体/首屏变大或出现运行时网络请求。
- 用装饰性动效、渐变光晕、重阴影干扰专注。
- 为了「好看」牺牲文字对比度、触控面积或键盘可达性。
- 把任何数据发送到服务端。

## 3. 约束

| 类别 | 约束 |
|---|---|
| 终端 | 移动端 375–430px 优先；安全区适配；底部 TabBar 固定；无横向滚动 |
| 离线 | Next.js 静态导出；运行时零网络请求；字体只用系统字体栈；图标打包进 bundle |
| 存储 | localStorage，key：`fz_todos`、`fz_active_timer`、`fz_focus_records`；写入失败 toast 提示 |
| 性能 | 首屏 < 1s；饼图渲染 < 100ms；零第三方运行时依赖（仅 React/Next + lucide-react） |
| 无障碍 | 触控目标 ≥ 44px、相邻间距 ≥ 8px；正文对比度 ≥ 4.5:1；键盘焦点可见；尊重 `prefers-reduced-motion`；仅图标按钮必须有 `aria-label` |
| 技术栈 | Next.js App Router + React + TypeScript（strict）+ Tailwind CSS v4；测试用 Vitest + Testing Library |

## 4. 方案选择

### 4.1 视觉方向：纸墨专注（已选）

| 方向 | 概述 | 取舍 |
|---|---|---|
| **A. 纸墨专注（选定）** | 纸白底 + 墨黑文字 + 单一青黛强调色；细分隔线、无阴影、宋体标题、等宽计时数字 | 低刺激、高对比、白天可读性最好；辨识度来自「纸感 + 仪表感计时」 |
| B. 深空专注 | 深墨蓝黑底 + 暖琥珀强调 | 夜间沉浸感强，但白天户外可读性弱，且容易落进通用深色模板 |
| C. 柔和呼吸 | 浅鼠尾草底 + 深松绿 + 暖珊瑚、大圆角卡片 | 亲和温暖，但气质偏健康冥想，与「极简工具」定位有偏差 |

选择 A 的理由：产品核心是「专注」，界面应当安静、低刺激、信息层级靠版式而非装饰；纸墨质感与计时数字形成“手账 + 计时器”的记忆点，同时天然满足高对比度要求。风格库组合：**E-Ink / Paper + Minimalism + Micro-interactions**。

### 4.2 离线方式：静态导出（已选）

- 选定：`output: 'export'`，运行时零网络请求、零后端，部署为任意静态站点即可离线使用。
- 未选：静态导出 + PWA Service Worker。PRD 的「断网可用」核心是业务逻辑不依赖网络；Service Worker 的缓存版本与更新策略增加实现和验证成本，非本期必需。

### 4.3 测试深度：核心逻辑 + 关键组件（已选）

- 纯函数（存储、计时、统计）全部单测；待办 CRUD、计时条、统计页、清空数据做关键组件测试。
- 未选「仅逻辑单测」与「不写测试」：计时恢复、跨日统计、百分比舍入的边界多，回归成本高于测试成本。
- 验证边界：自动化覆盖纯函数与 jsdom 组件流程 + `next build` 静态导出产物检查；安全区、iOS 键盘遮挡、真机左滑手感这类 jsdom 测不出的行为，放入最终任务的人工验收清单，不写 Playwright 脚本。

### 4.4 架构：纯函数核心 + 模块级 store + 客户端渲染

- **纯函数**：`lib/storage.ts`（读写与容错）、`lib/timer.ts`（计时状态迁移）、`lib/stats.ts`（聚合、Top N、百分比、格式化）、`lib/format.ts`（时间格式化）。
- **store**：`lib/store.ts` 模块级状态 + `useSyncExternalStore`，负责动作编排、持久化、跨组件同步；零外部依赖。
- 未选自研 Context + useReducer：持久化与跨组件订阅要写更多样板，且 Context 容易引发无关重渲染。
- 未选 Zustand：一个应用内单例 store 用不到中间件与生态。
- **静态导出要求所有数据在客户端读取**：页面外壳用 Server Component，交互区域下沉为 Client Component。
- **饼图**：纯 SVG 环形图（donut）+ 文本图例，自绘、可控、零依赖。环形是饼图的变体，中心可放总时长。

### 4.5 导航与路由

- 路由：`/todos`、`/stats`、`/me`；`/` 由客户端重定向到 `/todos`（避免静态导出下服务端重定向的不确定性）。
- 共享布局（AppShell）：内容区 + 计时条（仅活跃计时时出现）+ 固定 TabBar + Toast 视口，放在路由组 `app/(main)/layout.tsx`；`/` 重定向页不套该布局。
- `trailingSlash: true`，让静态托管在任意目录结构下都能解析 `/todos/`。
- 部署假设：托管在域名根路径（`/`），不配置 `basePath`/`assetPrefix`。若将来部署到子路径，再按托管方要求统一加前缀。

## 5. 视觉设计系统

### 5.1 色彩令牌

| 角色 | 令牌 | 值 | 用途 | 对比度（对 paper） |
|---|---|---|---|---|
| 页面底 | `paper` | `#F7F5EF` | 全局背景 | — |
| 浮层底 | `surface` | `#FFFDF8` | 卡片、输入框、弹层、Toast | — |
| 主文字 | `ink` | `#161616` | 标题、正文 | 16:1 |
| 次要文字 | `ink-muted` | `#5A574F` | 元信息、辅助说明 | ≈6.8:1 |
| 辅助文字 | `ink-subtle` | `#6B6860` | 占位符、弱提示 | ≈5.1:1 |
| 分隔线 | `line` | `#DFDACE` | 细线、卡片边框 | — |
| 强分隔线 | `line-strong` | `#C9C3B4` | 输入框边框、聚焦前边界 | — |
| 强调色 | `accent` | `#1F5F5B`（青黛） | 主按钮、激活 Tab、计时中 | ≈6.8:1 |
| 强调悬停 | `accent-strong` | `#174A47` | 按压/悬停 | — |
| 强调浅底 | `accent-soft` | `#E2ECE9` | 选中态底、标签底 | — |
| 强调上的文字 | `on-accent` | `#FBF9F4` | 主按钮文字 | ≈6.8:1 |
| 危险 | `danger` | `#A13A2B`（暗朱砂） | 删除、清空 | ≈6.1:1 |
| 危险浅底 | `danger-soft` | `#F5E4DF` | 危险按钮按压底 | — |
| 遮罩 | `overlay` | `rgba(22,22,22,0.36)` | 弹层背景 | — |

**饼图分类色**（6 色，按此顺序分配）：`#1F5F5B` 青黛、`#C1853A` 赭石、`#54698A` 灰蓝、`#9B4A3B` 檀褐、`#7C8B4F` 苔绿、`#A8A296` 其他（灰）。分类色只用于图形填充；每个扇区在图例中都有标题、时长、百分比文字，颜色不是唯一信息载体。

**焦点环**：`2px solid accent`，`outline-offset: 2px`；在强调色底上改用 `on-accent` 焦点环。

### 5.2 字体

只用系统字体，零网络请求、零布局偏移：

- `--font-serif`：`"Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", Georgia, "Times New Roman", serif` — 页面标题、统计大数字、弹层标题。
- `--font-sans`：`-apple-system, BlinkMacSystemFont, "PingFang SC", "HarmonyOS Sans SC", "Noto Sans SC", "Microsoft YaHei", sans-serif` — 正文、按钮、标签、输入。
- `--font-mono`：`ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace` — 仅计时数字与时长数字（功能需要：等宽数字不跳动）。

字号层级：

| 用途 | 字体 | 字号/行高 | 字重 |
|---|---|---|---|
| 页面标题 | serif | 22 / 1.3 | 600 |
| 统计主数字 | serif + `tabular-nums` | 36 / 1.15 | 600 |
| 计时数字 | mono + `tabular-nums` | 24 / 1.2 | 500 |
| 待办标题 / 正文 | sans | 16 / 1.5 | 500 / 400 |
| 按钮文字 | sans | 15 / 1.2 | 500 |
| 辅助信息 | sans | 13 / 1.5 | 400 |
| 标签/计数 | sans | 12 / 1.4 | 400 |
| 输入框 | sans | 16 / 1.5 | 400（≥16px，防 iOS 自动缩放） |

Android 上若无宋体则回退到无衬线，层级仍由字号与字重承担；这是可接受的降级。

### 5.3 布局概念

单列纵向，内容最大宽 430px 居中；桌面端列外露出比 `paper` 略深的 `#EDEAE1` 底。页面结构 = 顶部标题区（标题 + 右侧操作）+ 可滚动内容 + 底部固定区（计时条 + TabBar），底部内边距按 `TabBar(60px) + 安全区 + 计时条(若有)` 预留，用 CSS 变量计算。

```
待办页                                  统计页
┌──────────────────────────────┐        ┌──────────────────────────────┐
│ 待办                      ＋  │        │ 统计数据                      │
│ 12月23日 周三                 │        │ 12月23日 周三                 │
├──────────────────────────────┤        ├──────────────────────────────┤
│ 整理项目周报                  │        │ 累计专注                      │
│ 创建于 12月23日 14:05         │        │ 12h 30m                      │
│ 累计 1h 20m                   │        │ 共 8 次                       │
│              [开始专注] [⋯]  │        ├──────────────────────────────┤
├──────────────────────────────┤        │ 今日专注          12月23日    │
│ 阅读《深度工作》              │        │ 1h 5m                        │
│ 创建于 12月23日 13:40         │        │ 今天 3 次                     │
│              [开始专注] [⋯]  │        ├──────────────────────────────┤
│                              │        │ 专注时长分布                  │
│                              │        │      ╭────╮   整理周报 1h20m 35%│
│                              │        │     │ 环图 │  阅读     45m   20%│
│                              │        │      ╰────╯   ...            │
├──────────────────────────────┤        ├──────────────────────────────┤
│ ● 整理项目周报  00:12:34      │ 计时条  │  ▤ 待办  ◔ 统计数据  ○ 我的   │
│           [暂停] [结束并保存] │        └──────────────────────────────┘
├──────────────────────────────┤
│  ▤ 待办  ◔ 统计数据  ○ 我的   │  TabBar
└──────────────────────────────┘

我的页
┌──────────────────────────────┐
│ 我的                          │
│ 本地数据概况                  │
│ 待办            3 条          │
│ 专注记录        8 条          │
│          [清空所有数据]       │
│ 关于 FocusZone                │
│ 版本 1.0.0                    │
│ 数据仅保存在本设备浏览器，      │
│ 不上传、不同步。               │
└──────────────────────────────┘
```

**组件规则**：
- 卡片：`surface` 底 + 1px `line` 边框 + 4px 圆角 + 16px 内边距，**无阴影**。
- 按钮/输入框：6px 圆角，最小高度 44px；主按钮 `accent` 实底，次按钮透明底 + 1px `line-strong` 边框，文字按钮仅 `accent` 文字 + 44px 高度。
- 待办列表：行与行之间用 1px `line` 发丝线分隔，不用卡片包裹。
- 弹层（底部抽屉）：`surface` 底，顶部 14px 圆角，顶部 1px `line` 边；居中确认框 12px 圆角。
- TabBar：高 60px + `env(safe-area-inset-bottom)`，顶部 1px `line`；激活项为 `accent` 图标与文字，并在项顶部显示 2px `accent` 短横条（不只靠颜色）。
- 图标：lucide-react，统一 22px（列表内按钮 20px），线宽 1.75。

### 5.4 动效

| 场景 | 动效 | 时长 |
|---|---|---|
| 底部抽屉开/关 | 自下而上滑入（`cubic-bezier(0.22,1,0.36,1)`）/ 下滑退出 | 240ms / 180ms |
| 遮罩显隐 | 透明度渐隐渐显 | 180ms |
| Toast | 淡入 + 上移 8px | 180ms，3 秒后自动消失 |
| 饼图首次出现 | 扇区描边进度绘出（`stroke-dashoffset`） | 320ms ease-out |
| 运行中计时状态点 | 轻微呼吸（透明度 0.35↔1） | 1.8s 循环 |
| 按钮/链接状态色 | 颜色过渡 | 150ms |

- 列表不做逐项入场动画，FAB/按钮不做悬停缩放（触摸优先）。
- `prefers-reduced-motion: reduce` 时：呼吸点停止、饼图直接呈现、抽屉与 Toast 不做位移动画（瞬时显隐）。
- 只对 `transform` 和 `opacity` 做动画。

### 5.5 文案与语气

简体中文、动词开头、不卖弄。失败不道歉，直接说明发生了什么和怎么解决。空状态是邀请而不是终点。

| 位置 | 文案 |
|---|---|
| 页面标题 | 待办 / 统计数据 / 我的 |
| 待办空状态 | 当前没有待办，点击右上角 + 创建一个吧（PRD 原文）+ 按钮「新建待办」 |
| 统计空状态 | 暂无专注记录 + 按钮「去待办开始专注」 |
| 新建/编辑弹层 | 标题：新建待办 / 编辑待办；字段标签：标题；占位：要专注做什么？；计数：n/50；按钮：取消 / 保存 |
| 校验错误 | 请输入待办标题 / 标题不超过 50 字 |
| 待办行 | 创建于 M月D日 HH:mm；累计 Xh Ym（累计为 0 时不显示）；按钮：开始专注 / 计时中 / ⋯（aria-label：更多操作） |
| 计时条 | 专注中 / 已暂停；按钮：暂停 / 继续 / 结束并保存 |
| 删除确认 | 标题：删除这条待办？；说明：删除后无法恢复，相关专注记录会保留。；按钮：取消 / 删除 |
| 清空确认 | 标题：清空所有数据？；说明：将删除全部待办、专注记录和正在进行的计时，且无法恢复。；按钮：取消 / 清空 |
| 我的页 | 本地数据概况：待办 N 条、专注记录 N 条；按钮：清空所有数据；关于 FocusZone：版本 1.0.0 / 数据仅保存在本设备浏览器，不上传、不同步。 |
| Toast | 已保存专注记录 / 专注时长不足 1 秒，未保存 / 保存失败：本地存储不可用 / 已清空所有数据 / 已完成 / 当前有待办正在计时，请先结束 |

### 5.6 无障碍要点

- 图标按钮一律带 `aria-label`；TabBar 当前项带 `aria-current="page"`。
- 图标 + 文字按钮优先；纯图标仅限 `+`、`⋯`、关闭、TabBar（均有标签与文字）。
- 计时数字 `role="timer"` 但**不**设 `aria-live`（避免每秒播报）；暂停/继续状态变化用可见文字表达。
- Toast 容器 `role="status" aria-live="polite"`。
- 弹层：`role="dialog" aria-modal="true" aria-labelledby`；打开时聚焦标题输入框（新建/编辑）或取消按钮（确认框）；Esc 关闭；Tab 在弹层内循环；关闭后焦点回到触发按钮。
- 左滑只是补充操作：同一组「完成 / 编辑 / 删除」始终可以通过「⋯」按钮和长按菜单到达。
- 所有可点击区域 ≥ 44×44px，相邻 ≥ 8px；`touch-action: manipulation`；`overscroll-behavior: contain`。

## 6. 逻辑规则（精确约定）

### 6.1 待办

- `Todo = { id, title, createdAt, completed }`（与 PRD 一致）。
- `id`：`crypto.randomUUID()`，不可用时回退 `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`。
- 标题：`trim()` 后按 Unicode 码点计数，长度 1–50；输入框 `maxLength=50`，失焦/提交时校验并展示错误。
- 列表只展示 `completed === false` 的待办，按 `createdAt` 倒序（新建在最上）。
- 编辑入口：点击待办行本体（非行内按钮区域）进入编辑，符合 PRD 5.1.3；行内的「开始专注」「⋯」按钮自行阻止冒泡。左滑/拖拽超过阈值或长按打开菜单后，不触发行的点击编辑。
- 编辑：修改 `title`；若当前活跃计时属于该待办，同步更新计时条上的 `title`。
- 完成：`completed = true`（保留在存储中，列表中隐藏）；若该待办正在计时，先自动结束并保存本次专注记录（规则同 6.2 结束）。「我的」页“待办数量”统计未完成数量。
- 删除：必须先二次确认；若该待办正在计时，先自动结束并保存；从数组移除；已有专注记录保留（记录自带标题快照）。
- 清理：`clearAll` 同时清空三个 key，并重置内存状态。

### 6.2 正向计时

- `ActiveTimer = { todoId, title, startAt, accumulatedSec, running }`（与 PRD 一致）。
- 已用秒数：`elapsed(timer, now) = accumulatedSec + (running ? max(0, floor((now - startAt) / 1000)) : 0)`。`max(0, …)` 防止系统时钟回拨产生负数。
- 开始：仅当没有活跃计时时允许；写入 `{ todoId, title, startAt: now, accumulatedSec: 0, running: true }`。store 的 `startTimer(todoId, now)` 返回 `'started' | 'blocked' | 'storage-error'`。UI 规则：活跃计时所属待办的按钮显示「计时中」并使用原生 `disabled`；其他待办的「开始专注」保持可聚焦可点击，使用 `aria-disabled="true"` + 弱化样式，点击后不开启计时并提示 Toast「当前有待办正在计时，请先结束」。
- 暂停：`accumulatedSec = elapsed(timer, now)`，`running = false`，`startAt = now`。
- 继续：`startAt = now`，`running = true`（`accumulatedSec` 保留）。
- 结束并保存：`durationSec = elapsed(timer, now)`，`endAt = now`，`startAt = endAt - durationSec * 1000`。
  - `durationSec >= 1`：生成记录 `{ id, todoId, title, startAt, endAt, durationSec }` 追加到 `fz_focus_records`，清除活跃计时，Toast「已保存专注记录」。
  - `durationSec === 0`：不生成记录，清除活跃计时，Toast「专注时长不足 1 秒，未保存」。
- 刷新/切后台恢复：启动时读取 `fz_active_timer`；`running=true` 时按墙钟续算（关闭应用的时间也算在内，符合 PRD 公式）；`running=false` 保持暂停在原累计秒数。计时展示每 500ms 用 `Date.now()` 重算一次，不做逐秒累加，因此后台回来不漂移。
- 同一时间只有一个活跃计时；对同一待办可多次计时，产生多条记录。
- 计时中该待办行按钮显示「计时中」并禁用；计时条固定显示在 TabBar 上方。

### 6.3 统计数据

- 只统计已保存的 `fz_focus_records`；进行中的计时不计入。
- 累计：`{ totalSec: Σ durationSec, count: records.length }`。
- 当日：按本地时区自然日 00:00:00.000–23:59:59.999 统计，**以记录的 `endAt` 落在当日为准**（记录在结束时落账；不拆分跨午夜记录）。今日卡片显示「今天 N 次」与日期 `M月D日`。
- 时长格式化：`formatDuration(sec)` → `h = floor(sec/3600)`、`m = floor((sec % 3600) / 60)` → `${h}h ${m}m`（如 `0h 5m`、`12h 30m`；不足 1 分钟显示 `0h 0m`）。
- 计时格式化：`formatClock(sec)` → `HH:MM:SS`（小时不足两位补零，超过 99 原样显示）。
- 分布聚合：按 `title` 字符串聚合 `durationSec`（同名标题合并，即使来自不同待办）；按 `durationSec` 降序，相等时按标题 `localeCompare('zh-CN')` 升序；取前 5 项；其余分组合并为一个「其他」。分组数 ≤ 5 时不出现「其他」。
- 百分比：整数，使用最大余数法（先全部向下取整，剩余百分点按小数部分从大到小依次补 1，小数相同按数组顺序），保证合计恰好 100%。极小分组可能显示 0%。
- 空数据（无记录或总时长为 0）：两卡片显示 `0h 0m` / `0 次`，分布卡片显示空状态「暂无专注记录」与按钮「去待办开始专注」。
- 月度/年度不展示；饼图扇区顺序与图例顺序一致（降序，「其他」最后）。

### 6.4 存储与状态

- `lib/storage.ts`：`readJson<T>(key, fallback)`（缺失、非法 JSON、形状不符都回退默认且不抛错）、`writeJson(key, value): boolean`（`try/catch`，失败返回 `false`）、`removeKey(key)`。形状校验保持轻量：todos/records 必须是数组；activeTimer 必须是对象且含 `todoId/title/startAt/accumulatedSec/running`。
- 每个变更动作结束后立即写入对应 key；任一写入返回 `false`，对应动作返回 `false`，UI 弹 Toast「保存失败：本地存储不可用」。内存状态仍然更新（刷新后以最后一次成功写入为准）。
- store 快照：`{ hydrated, todos, activeTimer, focusRecords }`。服务端快照 `hydrated=false` 且全空；客户端挂载后调用一次 `hydrate()` 读 localStorage。`hydrated=false` 时页面渲染安静的占位（不闪空状态）。
- 动作返回：`addTodo/updateTodo/completeTodo/deleteTodo/startTimer/pauseTimer/resumeTimer/clearAll` 返回 `boolean`（持久化是否全部成功）；`finishTimer(now)` 返回 `{ ok: boolean; record: FocusRecord | null }`。
- 不做跨标签页同步（非目标）。

## 7. 代码结构

```
app/
  layout.tsx                  # html/body、viewport(viewport-fit=cover, theme-color)、全局字体与基础样式
  globals.css                 # Tailwind v4 引入 + @theme 令牌 + 基础样式
  page.tsx                    # 客户端重定向到 /todos（不套 AppShell）
  (main)/layout.tsx           # ToastProvider + AppShell
  (main)/todos/page.tsx       # Server Component 壳 → <TodosView />
  (main)/stats/page.tsx       # Server Component 壳 → <StatsView />
  (main)/me/page.tsx          # Server Component 壳 → <MeView />
components/
  shell/AppShell.tsx          # 内容区 + TimerBar + TabBar，底部留白计算
  shell/TabBar.tsx            # 三项导航，aria-current，激活短横条
  shell/TimerBar.tsx          # 每 500ms 重算 elapsed；暂停/继续/结束；Toast
  ui/Toast.tsx                # ToastProvider + useToast（单条替换，3s 自动消失）
  ui/Sheet.tsx                # 底部抽屉（遮罩、Esc、焦点管理、reduced-motion）
  ui/ConfirmDialog.tsx        # 二次确认弹层
  todos/TodosView.tsx         # 待办页状态编排（弹层开关、待删除项、Toast）
  todos/TodoItem.tsx          # 行展示、左滑露出操作、长按、「⋯」、开始专注
  todos/TodoSheet.tsx         # 新建/编辑标题表单
  todos/ActionSheet.tsx       # 待办操作菜单（完成/编辑/删除）
  stats/StatsView.tsx         # 累计/今日卡片 + 分布卡片 + 空状态
  stats/DonutChart.tsx        # 纯 SVG 环形图（含 a11y 描述）
  me/MeView.tsx               # 数据概况、清空数据、关于
lib/
  types.ts                    # Todo / FocusRecord / ActiveTimer
  storage.ts                  # 读写容错
  format.ts                   # formatClock / formatDuration / formatDateTime
  timer.ts                    # elapsedSeconds / pauseTimer / resumeTimer / finishTimer（纯函数）
  stats.ts                    # summarize / summarizeDay / aggregateByTitle / largestRemainder
  store.ts                    # 状态、动作、持久化、useFocusState
tests/
  setup.ts
  lib/storage.test.ts
  lib/timer.test.ts
  lib/stats.test.ts
  lib/store.test.ts
  components/todos.test.tsx
  components/timer.test.tsx
  components/stats.test.tsx
  components/me.test.tsx
```

依赖：运行时仅 `next`、`react`、`react-dom`、`lucide-react`；开发依赖 `typescript`、`tailwindcss`、`@tailwindcss/postcss`、`vitest`、`jsdom`、`@vitejs/plugin-react`、`@testing-library/react`、`@testing-library/user-event`、`@testing-library/jest-dom`。

## 8. 边界情况清单（Review Focus 来源）

1. **跨午夜/当日边界**：以 `endAt` 判定当日；23:59:59 结束算当天，00:00:00 算次日（本地时区）。
2. **不足 1 秒的计时**：不生成记录、清除计时、给明确 Toast。
3. **localStorage 损坏或不可写**：损坏数据回退默认不崩溃；写入失败仍更新内存并 Toast。
4. **运行中刷新恢复 + 时钟回拨**：刷新后按墙钟续算；`now < startAt` 时已用秒数不出现负数。
5. **同名标题聚合与 Top 5 舍入**：同名合并；分组 > 5 时「其他」合并；百分比合计恒为 100。
6. **计时中完成/删除待办**：先自动结束并保存（≥1 秒），再隐藏/移除待办。
7. **重复计时同一待办**：允许多次，产生多条记录，待办行「累计」为这些记录之和。
8. **互斥开启**：已有活跃计时时，对其他待办发起开始会被 store 拒绝并提示。
9. **单分类/空数据**：单分类环形占满 100%；无记录显示空状态，不做除零。
10. **静态导出首屏**：`hydrated=false` 时不闪空状态；`/` 直接进入 `/todos`。

## 9. 风险与应对

| 风险 | 应对 |
|---|---|
| Android 缺少中文宋体，标题回退无衬线 | 层级由字号/字重承担，可接受降级，不引入在线字体 |
| iOS 键盘遮挡底部抽屉输入框 | 抽屉内容顶部放输入框、`max-height: 90dvh`、内部可滚动；不依赖键盘高度计算 |
| 左滑与纵向滚动冲突 | 首次移动超过 10px 判定方向，仅水平左滑生效；`⋯` 与长按为等价入口 |
| 系统时钟跳变影响计时 | 墙钟计算 + 非负钳制；暂停时固化累计秒数 |
| iOS 安全区与底部固定元素重叠 | 底部留白与固定元素偏移统一用 `env(safe-area-inset-bottom)` |
| 静态导出路由托管差异 | `trailingSlash: true`，确认 `out/todos/index.html` 等产物存在 |

## 10. 留给实现者的自由

- 组件内部具体 JSX 结构与 Tailwind 类名组织。
- 左滑/长按手势的工程实现细节（指针事件、阈值），但需满足第 8 节冲突规则与 44px 触控要求。
- 测试中的 mock 方式与断言组织。
- 环形图 SVG 的具体路径计算（弧线或 `stroke-dasharray`），只要满足占比、单分类与 reduced-motion 规则。
