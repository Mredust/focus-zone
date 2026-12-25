import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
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
import { isShortId } from '@/lib/id'

const rec = (title: string, durationSec: number, endAt: number): FocusRecord => ({
  id: `${title}-${endAt}`, todoId: title, title, startAt: endAt - durationSec * 1000, endAt, durationSec,
})
function seed(records: FocusRecord[]) {
  writeFocusRecords(records)
  focusStore.hydrate()
}
beforeEach(() => { localStorage.clear(); focusStore.clearAll(); vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 23, 12, 0, 0)) })
afterEach(() => { vi.useRealTimers() })

it('无记录时显示 0 分、空状态引导与默认选中「日」', () => {
  render(<StatsView />)
  const total = screen.getByRole('region', { name: '累计专注' })
  expect(within(total).getByTestId('total-count')).toHaveTextContent('0')
  expect(within(total).getByTestId('total-duration')).toHaveTextContent('0分')
  expect(within(total).getByTestId('total-avg')).toHaveTextContent('0分')
  const today = screen.getByRole('region', { name: '今日专注' })
  expect(within(today).getByTestId('today-count')).toHaveTextContent('0')
  expect(within(today).getByTestId('today-duration')).toHaveTextContent('0分')
  expect(screen.getByRole('tab', { name: '日' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByRole('tab', { name: '周' })).toHaveAttribute('aria-selected', 'false')
  expect(screen.getByText('暂无专注记录')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '去待办开始专注' })).toHaveAttribute('href', '/todos')
})

it('累计/今日卡片按口径计算：次数、时长、日均时长', () => {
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
  expect(within(total).getByTestId('total-count')).toHaveTextContent('3')
  expect(within(total).getByTestId('total-duration')).toHaveTextContent('2小时0分')
  expect(within(total).getByTestId('total-avg')).toHaveTextContent('1小时0分')
  expect(within(today).getByTestId('today-count')).toHaveTextContent('2')
  expect(within(today).getByTestId('today-duration')).toHaveTextContent('1小时30分')
})

it('累计专注两端对齐并分散居中，今日专注各项水平垂直居中', () => {
  seed([rec('阅读', 1800, new Date(2026, 11, 23, 10, 0).getTime())])
  render(<StatsView />)
  const totalList = screen.getByRole('region', { name: '累计专注' }).querySelector('dl')
  expect(totalList).toHaveClass('flex', 'justify-between')
  const totalCells = screen.getByRole('region', { name: '累计专注' }).querySelectorAll('dl > div')
  expect(totalCells).toHaveLength(3)
  expect(totalCells[0]).toHaveClass('flex-1', 'items-start', 'justify-center', 'text-left')
  expect(totalCells[1]).toHaveClass('flex-1', 'items-center', 'justify-center', 'text-center')
  expect(totalCells[2]).toHaveClass('flex-1', 'items-end', 'justify-center', 'text-right')
  const todayCells = screen.getByRole('region', { name: '今日专注' }).querySelectorAll('dl > div')
  expect(todayCells).toHaveLength(2)
  todayCells.forEach((cell) => {
    expect(cell).toHaveClass('items-center', 'justify-center', 'text-center')
  })
})

it('实心饼图内只有名称、引导线外是时长，下方图例展示时长与占比，支持日/周/月筛选', () => {
  const dec1 = new Date(2026, 11, 1, 10, 0).getTime()
  const dec22 = new Date(2026, 11, 22, 10, 0).getTime()
  const dec23 = new Date(2026, 11, 23, 10, 0).getTime()
  seed([
    rec('整理周报', 3600, dec23),
    rec('阅读', 1800, dec23),
    rec('整理周报', 1800, dec22),
    rec('复习', 600, dec1),
  ])
  render(<StatsView />)
  const dist = screen.getByRole('region', { name: '专注时长分布' })
  expect(screen.getByRole('tab', { name: '日' })).toHaveClass('text-[12px]', 'h-9')
  // 时间范围选择器在卡片内水平垂直居中
  const tablist = screen.getByRole('tablist', { name: '统计时间范围' })
  expect(tablist).toHaveClass('items-center')
  expect(tablist.parentElement).toHaveClass('justify-center')
  expect(screen.getByRole('tab', { name: '日' })).toHaveClass('inline-flex', 'items-center', 'justify-center')
  // 默认「日」：仅今日
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('1小时30分')
  const sectors = within(dist).getAllByTestId('pie-sector')
  expect(sectors).toHaveLength(2)
  expect(sectors[0]).toHaveAttribute('fill', '#F58A9B')
  expect(sectors[1]).toHaveAttribute('fill', '#7FC8C2')
  // 扇区内名称 + 下方图例各出现一次；引导线外只有时长，无百分比（时长与图例各一处）
  expect(within(dist).getAllByText('整理周报')).toHaveLength(2)
  // 扇区内名称字体为 300
  const insideLabel = within(dist).getByRole('img', { name: /整理周报 67%/ }).querySelector('text[font-weight="300"]')
  expect(insideLabel).toHaveTextContent('整理周报')
  expect(within(dist).getAllByText('1小时0分')).toHaveLength(2)
  expect(within(dist).getAllByText('67%')).toHaveLength(1)
  const legendItems = within(dist).getAllByTestId('legend-item')
  expect(legendItems).toHaveLength(2)
  legendItems.forEach((li) => {
    expect(li).toHaveClass('items-center')
  })
  expect(within(dist).getAllByTestId('legend-percent').map((el) => el.textContent)).toEqual(['67%', '33%'])
  expect(within(dist).getByRole('img', { name: /整理周报 67%/ })).toBeInTheDocument()
  // 「周」：包含昨日
  fireEvent.click(screen.getByRole('tab', { name: '周' }))
  expect(screen.getByRole('tab', { name: '周' })).toHaveAttribute('aria-selected', 'true')
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('2小时0分')
  expect(within(dist).getAllByTestId('legend-percent').map((el) => el.textContent)).toEqual(['75%', '25%'])
  // 「月」：包含 12/1
  fireEvent.click(screen.getByRole('tab', { name: '月' }))
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('2小时10分')
  expect(within(dist).getAllByTestId('legend-item')).toHaveLength(3)
  const monthPercents = within(dist).getAllByTestId('legend-percent').map((el) => Number(el.textContent?.replace('%', '')))
  expect(monthPercents.reduce((a, b) => a + b, 0)).toBe(100)
})

it('点击自定义弹出日期弹窗，取消不生效，确认后才应用所选范围', () => {
  const dec1 = new Date(2026, 11, 1, 10, 0).getTime()
  const dec23 = new Date(2026, 11, 23, 10, 0).getTime()
  seed([rec('复习', 600, dec1), rec('阅读', 1800, dec23)])
  render(<StatsView />)
  const dist = screen.getByRole('region', { name: '专注时长分布' })
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('30分')
  // 打开弹窗但取消：仍保持「日」
  fireEvent.click(screen.getByRole('tab', { name: '自定义' }))
  let dialog = screen.getByRole('dialog')
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('30分')
  expect(screen.getByRole('tab', { name: '日' })).toHaveAttribute('aria-selected', 'true')
  fireEvent.click(within(dialog).getByRole('button', { name: '取消' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('tab', { name: '日' })).toHaveAttribute('aria-selected', 'true')
  // 再次打开并确认 12/1–12/1：只统计复习
  fireEvent.click(screen.getByRole('tab', { name: '自定义' }))
  dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('开始日期'), { target: { value: '2026-12-01' } })
  fireEvent.change(within(dialog).getByLabelText('结束日期'), { target: { value: '2026-12-01' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '确定' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('tab', { name: '自定义' })).toHaveAttribute('aria-selected', 'true')
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('10分')
  expect(within(dist).getAllByTestId('legend-percent').map((el) => el.textContent)).toEqual(['100%'])
  expect(within(dist).getAllByTestId('pie-sector')).toHaveLength(1)
  // 自定义范围下左右切换按钮禁用
  expect(screen.getByRole('button', { name: '上一日' })).toBeDisabled()
  expect(screen.getByRole('button', { name: '下一日' })).toBeDisabled()
})

it('左右按钮按锚点日期切换上一日/下一日，日/周口径随之变化', () => {
  const dec15 = new Date(2026, 11, 15, 10, 0).getTime()
  const dec22 = new Date(2026, 11, 22, 10, 0).getTime()
  const dec23 = new Date(2026, 11, 23, 10, 0).getTime()
  seed([rec('A', 600, dec23), rec('A', 1800, dec22), rec('B', 1200, dec15)])
  render(<StatsView />)
  const dist = screen.getByRole('region', { name: '专注时长分布' })
  expect(within(dist).getByTestId('dist-anchor')).toHaveTextContent('2026-12-23')
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('10分')
  expect(screen.getByRole('button', { name: '下一日' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: '上一日' }))
  expect(within(dist).getByTestId('dist-anchor')).toHaveTextContent('2026-12-22')
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('30分')
  expect(screen.getByRole('button', { name: '下一日' })).toBeEnabled()
  // 锚点 12-22（周二）切周：本周 12/21–12/27，含 12-22 与 12-23
  fireEvent.click(screen.getByRole('tab', { name: '周' }))
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('40分')
  // 回退到 12-20（周日）：所在周为 12/14–12/20，含 12-15
  fireEvent.click(screen.getByRole('button', { name: '上一日' }))
  fireEvent.click(screen.getByRole('button', { name: '上一日' }))
  expect(within(dist).getByTestId('dist-anchor')).toHaveTextContent('2026-12-20')
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('20分')
  // 切回日：12-20 无记录 → 空状态；下一日可回到 12-23
  fireEvent.click(screen.getByRole('tab', { name: '日' }))
  expect(screen.getByText('暂无专注记录')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('tab', { name: '周' }))
  fireEvent.click(screen.getByRole('button', { name: '下一日' }))
  fireEvent.click(screen.getByRole('button', { name: '下一日' }))
  expect(within(dist).getByTestId('dist-anchor')).toHaveTextContent('2026-12-22')
  fireEvent.click(screen.getByRole('button', { name: '下一日' }))
  expect(within(dist).getByTestId('dist-anchor')).toHaveTextContent('2026-12-23')
  expect(screen.getByRole('button', { name: '下一日' })).toBeDisabled()
})

it('自定义弹窗日期缺失时提示错误且不应用', () => {
  seed([rec('阅读', 1800, new Date(2026, 11, 23, 10, 0).getTime())])
  render(<StatsView />)
  fireEvent.click(screen.getByRole('tab', { name: '自定义' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('开始日期'), { target: { value: '' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '确定' }))
  expect(within(dialog).getByRole('alert')).toHaveTextContent('请选择有效的起止日期')
  expect(screen.getByRole('tab', { name: '日' })).toHaveAttribute('aria-selected', 'true')
})

it('所选时间范围无记录时显示空状态，切换到含记录的范围后恢复', () => {
  const dec22 = new Date(2026, 11, 22, 10, 0).getTime()
  seed([rec('阅读', 1800, dec22)])
  render(<StatsView />)
  expect(screen.getByText('暂无专注记录')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('tab', { name: '周' }))
  expect(screen.queryByText('暂无专注记录')).not.toBeInTheDocument()
  expect(screen.getByTestId('dist-total')).toHaveTextContent('30分')
})

it('超过 5 个分组时饼图出现「其他」且百分比合计 100', () => {
  const today = new Date(2026, 11, 23, 9, 0).getTime()
  seed(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((t, i) => rec(t, (7 - i) * 60, today + i)))
  render(<StatsView />)
  const dist = screen.getByRole('region', { name: '专注时长分布' })
  const legendItems = within(dist).getAllByTestId('legend-item')
  expect(legendItems).toHaveLength(6)
  expect(legendItems[5]).toHaveTextContent('其他')
  const percents = within(dist).getAllByTestId('legend-percent').map((el) => Number(el.textContent?.replace('%', '')))
  expect(percents).toHaveLength(6)
  expect(percents.reduce((a, b) => a + b, 0)).toBe(100)
})

it('分布卡片下方展示近 7 天每日专注分钟折线图', () => {
  const today = new Date(2026, 11, 23, 9, 0).getTime()
  const yesterday = new Date(2026, 11, 22, 9, 0).getTime()
  const twoDaysAgo = new Date(2026, 11, 21, 9, 0).getTime()
  const old = new Date(2026, 11, 10, 9, 0).getTime()
  seed([
    rec('A', 1800, today),
    rec('B', 3600, yesterday),
    rec('C', 900, twoDaysAgo),
    rec('D', 1800, old),
  ])
  render(<StatsView />)
  const trend = screen.getByRole('region', { name: '每日专注趋势' })
  const chart = within(trend).getByRole('img', { name: /每日专注趋势/ })
  expect(chart).toHaveAccessibleName(/12-23 30 分钟/)
  expect(chart).toHaveAccessibleName(/12-22 60 分钟/)
  expect(chart).toHaveAccessibleName(/12-17 0 分钟/)
  expect(within(trend).getByTestId('daily-line').getAttribute('points')?.split(' ')).toHaveLength(7)
  expect(within(trend).getAllByTestId('daily-dot')).toHaveLength(7)
  expect(within(trend).getByText('分钟')).toBeInTheDocument()
  expect(within(trend).getByText('12-17')).toBeInTheDocument()
  expect(within(trend).queryByText('12/17')).not.toBeInTheDocument()
  expect(within(trend).getByText('60')).toBeInTheDocument()
})

it('折线图下方展示当月每日学习热力图', () => {
  const dec18 = new Date(2026, 11, 18, 9, 0).getTime()
  const dec23 = new Date(2026, 11, 23, 9, 0).getTime()
  const nov30 = new Date(2026, 10, 30, 9, 0).getTime()
  seed([rec('算法', 408 * 60, dec18), rec('学习', 1800, dec23), rec('旧', 1800, nov30)])
  render(<StatsView />)
  const heat = screen.getByRole('region', { name: '学习热力图' })
  expect(within(heat).getByText('2026年12月')).toBeInTheDocument()
  // 2026-12-01 为周二：周一为首列，前面补 1 个空位
  expect(within(heat).getAllByTestId('heat-blank')).toHaveLength(1)
  const cells = within(heat).getAllByTestId('heat-cell')
  expect(cells).toHaveLength(31)
  // 无记录日只显示日期数字
  expect(cells[0]).toHaveTextContent('1')
  expect(cells[0].textContent).toBe('1')
  // 有记录日显示保留一位小数的时长（小时）
  expect(cells[17]).toHaveTextContent('18')
  expect(cells[17]).toHaveTextContent('6.8h')
  expect(cells[22]).toHaveTextContent('23')
  expect(cells[22]).toHaveTextContent('0.5h')
  expect(cells[21].textContent).toBe('22')
  // 不同强度使用不同背景色
  expect(cells[17].firstElementChild).toHaveStyle({ backgroundColor: '#1F5F5B' })
  expect(cells[22].firstElementChild).toHaveStyle({ backgroundColor: '#CFE3DF' })
  expect(cells[0].firstElementChild).toHaveStyle({ backgroundColor: '#F0EEE8' })
})

it('点击热力图日期后在卡片下方展示当天计时数据，可逐条删除记录', () => {
  const dec18 = new Date(2026, 11, 18, 9, 0).getTime()
  const dec23 = new Date(2026, 11, 23, 9, 0).getTime()
  seed([
    rec('算法', 408 * 60, dec18),
    rec('学习', 1800, dec18),
    rec('阅读', 1800, dec23),
  ])
  render(<StatsView />)
  const heat = screen.getByRole('region', { name: '学习热力图' })
  expect(screen.queryByRole('region', { name: '当日专注记录' })).not.toBeInTheDocument()
  const cells = within(heat).getAllByTestId('heat-cell')
  fireEvent.click(cells[17])
  expect(cells[17]).toHaveAttribute('aria-pressed', 'true')
  const detail = screen.getByRole('region', { name: '当日专注记录' })
  expect(within(detail).getByTestId('heat-selected-date')).toHaveTextContent('12月18日')
  const rows = within(detail).getAllByTestId('day-record')
  expect(rows).toHaveLength(2)
  expect(rows[0]).toHaveTextContent('算法')
  expect(rows[0]).toHaveTextContent('6小时48分')
  expect(rows[1]).toHaveTextContent('学习')
  expect(rows[1]).toHaveTextContent('30分')

  fireEvent.click(within(detail).getByRole('button', { name: '删除 算法 记录' }))
  expect(focusStore.getState().focusRecords).toHaveLength(2)
  expect(within(detail).getAllByTestId('day-record')).toHaveLength(1)
  expect(within(detail).getByTestId('day-record')).toHaveTextContent('学习')

  fireEvent.click(within(detail).getByRole('button', { name: '删除 学习 记录' }))
  expect(within(detail).getByText('当天暂无专注记录')).toBeInTheDocument()
  expect(within(detail).queryByTestId('day-record')).not.toBeInTheDocument()

  // 点击无记录日期
  fireEvent.click(cells[0])
  expect(within(detail).getByTestId('heat-selected-date')).toHaveTextContent('12月1日')
  expect(within(detail).getByText('当天暂无专注记录')).toBeInTheDocument()
})

it('顶部右侧加号按钮打开添加专注记录弹窗，校验后按已有待办生成指定日期时长分布并定位到该日', () => {
  focusStore.addTodo('算法', 1000)
  focusStore.addTodo('学习', 2000)
  seed([])
  render(<StatsView />)
  fireEvent.click(screen.getByRole('button', { name: '添加专注记录' }))
  const dialog = screen.getByRole('dialog', { name: '添加专注记录' })
  const dateInput = within(dialog).getByLabelText('日期')
  expect(dateInput).toHaveValue('2026-12-23')

  // 未填写时长
  fireEvent.click(within(dialog).getByRole('button', { name: '添加' }))
  expect(within(dialog).getByRole('alert')).toHaveTextContent('请输入至少一个大于 0 的时长')

  // 日期为空
  fireEvent.change(dateInput, { target: { value: '' } })
  fireEvent.change(within(dialog).getByLabelText('算法 小时'), { target: { value: '1' } })
  fireEvent.change(within(dialog).getByLabelText('算法 分钟'), { target: { value: '30' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '添加' }))
  expect(within(dialog).getByRole('alert')).toHaveTextContent('请选择有效的日期')

  // 有效提交：小时 + 分钟组合换算
  fireEvent.change(dateInput, { target: { value: '2026-12-22' } })
  fireEvent.change(within(dialog).getByLabelText('学习 分钟'), { target: { value: '30' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '添加' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  const records = focusStore.getState().focusRecords
  expect(records).toHaveLength(2)
  const algorithm = records.find((r) => r.title === '算法')!
  expect(algorithm.todoId).toBe(focusStore.getState().todos.find((t) => t.title === '算法')!.id)
  expect(algorithm.durationSec).toBe(5400)
  expect(algorithm.endAt).toBe(new Date(2026, 11, 22, 12, 0, 0, 0).getTime())
  expect(algorithm.startAt).toBe(algorithm.endAt - 5400 * 1000)
  expect(isShortId(algorithm.id)).toBe(true)
  expect(records.find((r) => r.title === '学习')!.durationSec).toBe(1800)
  expect(isShortId(records[0].id)).toBe(true)

  const dist = screen.getByRole('region', { name: '专注时长分布' })
  expect(within(dist).getByTestId('dist-anchor')).toHaveTextContent('2026-12-22')
  expect(within(dist).getByTestId('dist-total')).toHaveTextContent('2小时0分')
  const legend = within(dist).getAllByTestId('legend-item')
  expect(legend).toHaveLength(2)
  expect(legend[0]).toHaveTextContent('算法')
  expect(legend[0]).toHaveTextContent('1小时30分')
  expect(legend[0]).toHaveTextContent('75%')
  expect(legend[1]).toHaveTextContent('学习')
  expect(legend[1]).toHaveTextContent('25%')
  const trend = screen.getByRole('region', { name: '每日专注趋势' })
  expect(within(trend).getByRole('img', { name: /每日专注趋势/ })).toHaveAccessibleName(/12-22 120 分钟/)
})

it('没有待办时添加专注记录弹窗提示先创建待办且不可提交', () => {
  seed([])
  render(<StatsView />)
  fireEvent.click(screen.getByRole('button', { name: '添加专注记录' }))
  const dialog = screen.getByRole('dialog', { name: '添加专注记录' })
  expect(within(dialog).getByText('暂无待办，请先去待办页创建任务')).toBeInTheDocument()
  expect(within(dialog).getByRole('button', { name: '添加' })).toBeDisabled()
})
