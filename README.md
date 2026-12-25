# FocusZone

本地优先、移动端优先的极简专注与待办工具：管理待办 → 对任务正向计时 → 查看专注统计。数据同时保存在浏览器本地（localStorage）与 Supabase PostgreSQL 云端：启动时自动从云端同步并回写本地缓存，本地有数据而云端为空时自动上传迁移；云端不可用时自动退回纯本地模式，不影响使用。

## 功能

- **待办**：新增 / 编辑 / 完成 / 左滑删除，点击「开始专注」直接进入专注计时；已完成与未完成分组展示
- **专注**：点击开始后进入独立专注页，仅保留计时与暂停 / 继续 / 终止；退出页面后计时在后台继续，底部计时条可回到专注页；单次专注时长不足 1 分钟时终止不保存记录
- **统计**
  - 累计专注（次数 / 时长 / 日均时长）与今日专注（次数 / 时长）
  - 专注时长分布：实心饼图（扇区内显示名称、引导线外显示时长），支持日 / 周 / 月 / 自定义范围筛选与上一日 / 下一日切换；下方展示图例（时长、占比）与总计
  - 每日专注趋势：近 7 天每日专注分钟数折线图
  - 学习热力图：当月每日学习时长日历热力图
  - 补录专注：统计数据右上角 + 按钮，可按已有待办填写指定日期的专注时长并生成对应时长的分布记录
- **我的**：本地数据概况、数据备份（导出 JSON / 导入 JSON，导入需二次确认并覆盖当前数据）、清空所有数据、关于
- **备份格式**：

```json
{
  "app": "FocusZone",
  "schemaVersion": 1,
  "exportedAt": "2026-12-24T08:30:00.000Z",
  "data": {
    "todos": [
      { "id": "ab12cd34", "title": "算法", "createdAt": 1798077343184, "completed": false }
    ],
    "focusRecords": [
      {
        "id": "ef56gh78",
        "todoId": "ab12cd34",
        "title": "算法",
        "startAt": 1798077354127,
        "endAt": 1798077356127,
        "durationSec": 2
      }
    ],
    "activeTimer": null
  }
}
```

- **本地存储**：`fz_todos`、`fz_active_timer`、`fz_focus_records`；待办 id、记录 id、todoId 均为 8 位小写字母数字短 id（如 `ab12cd34`），导入旧备份时会自动规范为 8 位并重映射引用
- **云端持久化**：通过服务端接口 `/api/storage/` 读写 Supabase PostgreSQL，所有表以 `fz_` 为前缀（避免与同库其它项目冲突），首次访问时自动建表：
  - `fz_todos`：待办
  - `fz_focus_records`：专注记录
  - `fz_active_timer`：当前进行中的计时（单行）

## 技术栈

- Next.js 16（App Router，Node 服务端路由处理器）、React 19、TypeScript（strict）
- Tailwind CSS v4、lucide-react
- PostgreSQL（`pg` 驱动，Supabase）
- Vitest + Testing Library（jsdom）

## 目录结构

```
app/                    页面与全局样式（/、/todos、/focus、/stats、/me）
app/api/storage/        云端持久化接口（GET 拉取 / PUT 覆盖保存）
components/
  focus/                专注页 FocusView
  me/                   我的页 MeView（含数据备份）
  shell/                AppShell、TabBar、TimerBar
  stats/                StatsView、PieChart、RangeTabs、CustomRangeDialog、ManualRecordSheet、DailyLineChart、Heatmap
  todos/                TodosView、TodoItem、TodoSheet、ActionSheet
  ui/                   Sheet、ConfirmDialog、Toast
lib/                    纯函数与状态：store、storage、remote、db、timer、stats、format、gesture、backup、manual、id、types
docs/                   产品文档（PRD）
tests/                  单元测试与组件测试
```

## 本地开发

```bash
npm install
cp .env.example .env.local   # 填入 DATABASE_URL（或直接创建 .env.local）
npm run dev        # 开发服务器 http://localhost:3000
npm test           # 运行全部测试
npm run build      # 生产构建（Node 服务）
```

环境变量：

- `DATABASE_URL`：Supabase PostgreSQL 连接串，如 `postgresql://postgres:<密码>@db.<project-ref>.supabase.co:5432/postgres`，或 Supabase 提供的连接池地址（如 `...@aws-1-<region>.pooler.supabase.com:6543/postgres`）；密码中的特殊字符需 URL 编码，如 `$` 写成 `%24`。修改 `.env.local` 后需重启 `npm run dev` 生效。

## 部署

项目已关联 Vercel（项目 `focus-zone`），推送到 GitHub `master` 会自动部署；线上地址：https://focus-zone.vercel.app

部署前需在 Vercel 项目环境变量中配置 `DATABASE_URL`（Production / Preview）。手动部署（如本机网络需要代理，可先设置 `HTTPS_PROXY`）：

```bash
vercel deploy --scope redust
```
