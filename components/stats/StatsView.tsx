'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { focusStore, useFocusState } from '@/lib/store'
import { buildManualRecords, dayOffsetFromToday } from '@/lib/manual'
import type { ManualDurationInput } from '@/lib/manual'
import {
  aggregateByTitle,
  averageDailySec,
  customRange,
  dailySeries,
  filterByRange,
  monthlyHeatmap,
  rangeBounds,
  summarize,
  summarizeDay,
} from '@/lib/stats'
import type { RangeKey } from '@/lib/stats'
import {
  durationParts,
  formatDateWithWeekday,
  formatDayLabel,
  formatDurationCN,
  formatYearMonth,
} from '@/lib/format'
import { RangeTabs } from './RangeTabs'
import { CHART_COLORS, PieChart } from './PieChart'
import { DailyLineChart } from './DailyLineChart'
import { Heatmap } from './Heatmap'
import { CustomRangeDialog } from './CustomRangeDialog'
import { ManualRecordSheet } from './ManualRecordSheet'

function DurationValue({
  sec,
  testId,
  align = 'center',
}: {
  sec: number
  testId: string
  align?: 'start' | 'center' | 'end'
}) {
  const { hours, minutes } = durationParts(sec)
  const justify = align === 'start' ? 'justify-start' : align === 'end' ? 'justify-end' : 'justify-center'
  return (
    <dd
      data-testid={testId}
      className={`mt-1 flex flex-wrap items-baseline ${justify} font-serif text-[22px] font-semibold leading-[1.2] tabular-nums text-accent`}
    >
      {hours > 0 ? (
        <>
          <span>{hours}</span>
          <span className="ml-0.5 text-[12px] font-normal leading-[1.4] text-ink-muted">小时</span>
        </>
      ) : null}
      <span className={hours > 0 ? 'ml-1' : ''}>{minutes}</span>
      <span className="ml-0.5 text-[12px] font-normal leading-[1.4] text-ink-muted">分</span>
    </dd>
  )
}

function toDateValue(ts: number): string {
  const d = new Date(ts)
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

const TREND_DAYS = 7

export function StatsView() {
  const { hydrated, focusRecords, todos } = useFocusState()
  const [rangeKey, setRangeKey] = useState<RangeKey>('day')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [anchorOffset, setAnchorOffset] = useState(0)
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const now = Date.now()

  const total = summarize(focusRecords)
  const today = summarizeDay(focusRecords, now)
  const avg = averageDailySec(focusRecords)
  const series = dailySeries(focusRecords, TREND_DAYS, now)
  const heatCells = monthlyHeatmap(focusRecords, now)
  const selectedDayRecords =
    selectedDay === null
      ? []
      : filterByRange(focusRecords, rangeBounds('day', selectedDay)).sort((a, b) => a.endAt - b.endAt)

  const anchorDate = new Date(now)
  anchorDate.setDate(anchorDate.getDate() + anchorOffset)
  const anchorTs = anchorDate.getTime()
  const isCustom = rangeKey === 'custom'

  const bounds = isCustom ? customRange(customStart, customEnd) : rangeBounds(rangeKey, anchorTs)
  const rangedRecords = bounds ? filterByRange(focusRecords, bounds) : []
  const rangedSummary = summarize(rangedRecords)
  const slices = aggregateByTitle(rangedRecords)

  function defaultCustomDates() {
    const start = new Date(now)
    start.setDate(start.getDate() - (TREND_DAYS - 1))
    return { start: toDateValue(start.getTime()), end: toDateValue(now) }
  }

  function handleRangeChange(key: RangeKey) {
    if (key === 'custom') {
      setPickerOpen(true)
      return
    }
    setRangeKey(key)
  }

  function handleCustomConfirm(start: string, end: string) {
    setCustomStart(start)
    setCustomEnd(end)
    setRangeKey('custom')
    setPickerOpen(false)
  }

  function handleManualConfirm(date: string, entries: ManualDurationInput[]): string | null {
    const records = buildManualRecords(todos, entries, date, now)
    if (!focusStore.addRecords(records)) return '保存失败：本地存储不可用'
    const offset = dayOffsetFromToday(date, now)
    if (offset !== null) setAnchorOffset(offset)
    setManualOpen(false)
    return null
  }

  const defaults = defaultCustomDates()

  const header = (
    <header className="flex items-start justify-between gap-2 px-4 pt-6">
      <div>
        <h1 className="font-serif text-[22px] font-semibold leading-[1.3] text-ink">统计数据</h1>
        {hydrated ? (
          <p className="mt-1 text-[13px] leading-[1.5] text-ink-muted">{formatDateWithWeekday(now)}</p>
        ) : (
          <p aria-hidden="true" className="mt-1 h-[20px]" />
        )}
      </div>
      <button
        type="button"
        aria-label="添加专注记录"
        disabled={!hydrated}
        onClick={() => setManualOpen(true)}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-line-strong bg-surface text-ink active:bg-paper disabled:opacity-40"
      >
        <Plus aria-hidden="true" size={22} strokeWidth={1.75} />
      </button>
    </header>
  )

  if (!hydrated) {
    return (
      <div>
        {header}
        <div className="px-4 pt-4">
          <div aria-hidden="true" className="h-28 rounded-[10px] border border-line bg-surface" />
        </div>
      </div>
    )
  }

  return (
    <div>
      {header}
      <div className="flex flex-col gap-3 px-4 pt-4">
        <section
          aria-labelledby="stats-total-title"
          className="rounded-[10px] border border-line bg-surface p-4"
        >
          <h2 id="stats-total-title" className="text-[13px] font-medium leading-[1.5] text-ink">
            累计专注
          </h2>
          <dl className="mt-3 flex items-stretch justify-between gap-2">
            <div className="flex flex-1 flex-col items-start justify-center text-left">
              <dt className="text-[12px] leading-[1.4] text-ink-muted">次数</dt>
              <dd
                data-testid="total-count"
                className="mt-1 font-serif text-[28px] font-semibold leading-[1.15] tabular-nums text-accent"
              >
                {total.count}
              </dd>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <dt className="text-[12px] leading-[1.4] text-ink-muted">时长</dt>
              <DurationValue sec={total.totalSec} testId="total-duration" align="center" />
            </div>
            <div className="flex flex-1 flex-col items-end justify-center text-right">
              <dt className="text-[12px] leading-[1.4] text-ink-muted">日均时长</dt>
              <DurationValue sec={avg} testId="total-avg" align="end" />
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="stats-today-title"
          className="rounded-[10px] border border-line bg-surface p-4"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="stats-today-title" className="text-[13px] font-medium leading-[1.5] text-ink">
              今日专注
            </h2>
            <span className="text-[12px] leading-[1.4] text-ink-subtle">{formatDayLabel(now)}</span>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2">
            <div className="flex h-full flex-col items-center justify-center text-center">
              <dt className="text-[12px] leading-[1.4] text-ink-muted">次数</dt>
              <dd
                data-testid="today-count"
                className="mt-1 text-center font-serif text-[28px] font-semibold leading-[1.15] tabular-nums text-accent"
              >
                {today.count}
              </dd>
            </div>
            <div className="flex h-full flex-col items-center justify-center text-center">
              <dt className="text-[12px] leading-[1.4] text-ink-muted">时长</dt>
              <DurationValue sec={today.totalSec} testId="today-duration" />
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="stats-dist-title"
          className="rounded-[10px] border border-line bg-surface p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <h2 id="stats-dist-title" className="text-[13px] font-medium leading-[1.5] text-ink">
                专注时长分布
              </h2>
              <span
                data-testid="dist-anchor"
                className="text-[12px] leading-[1.4] tabular-nums text-ink-subtle"
              >
                {toDateValue(anchorTs)}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="上一日"
                disabled={isCustom}
                onClick={() => setAnchorOffset((value) => value - 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors duration-150 hover:text-ink active:bg-accent-soft disabled:opacity-40"
              >
                <ChevronLeft size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="下一日"
                disabled={isCustom || anchorOffset >= 0}
                onClick={() => setAnchorOffset((value) => Math.min(value + 1, 0))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors duration-150 hover:text-ink active:bg-accent-soft disabled:opacity-40"
              >
                <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="mt-3 flex justify-center">
            <RangeTabs value={rangeKey} onChange={handleRangeChange} />
          </div>
          {slices.length === 0 ? (
            <div className="flex flex-col items-center py-10 text-center">
              <p className="text-[13px] leading-[1.5] text-ink-muted">暂无专注记录</p>
              <Link
                href="/todos"
                className="mt-4 inline-flex h-11 items-center justify-center rounded-[6px] bg-accent px-5 text-[15px] font-medium leading-[1.2] text-on-accent active:bg-accent-strong focus-visible:outline-on-accent"
              >
                去待办开始专注
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-2">
                <PieChart slices={slices} />
              </div>
              <p className="mt-2 text-center text-[13px] leading-[1.5] text-ink-muted">
                总计{' '}
                <span data-testid="dist-total" className="font-medium text-ink">
                  {formatDurationCN(rangedSummary.totalSec)}
                </span>
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
                {slices.map((slice, index) => (
                  <li key={slice.title} data-testid="legend-item" className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] leading-[1.5] text-ink">{slice.title}</p>
                      <p className="text-[11px] leading-[1.4] tabular-nums text-ink-muted">
                        {formatDurationCN(slice.durationSec)}
                      </p>
                    </div>
                    <span
                      data-testid="legend-percent"
                      className="shrink-0 font-mono text-[13px] leading-[1.5] tabular-nums text-ink"
                    >
                      {slice.percent}%
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section
          aria-labelledby="stats-trend-title"
          className="rounded-[10px] border border-line bg-surface p-4"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="stats-trend-title" className="text-[13px] font-medium leading-[1.5] text-ink">
              每日专注趋势
            </h2>
            <span className="text-[12px] leading-[1.4] text-ink-subtle">近 {TREND_DAYS} 天</span>
          </div>
          <div className="mt-3">
            <DailyLineChart points={series} />
          </div>
        </section>

        <section
          aria-labelledby="stats-heat-title"
          className="rounded-[10px] border border-line bg-surface p-4"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="stats-heat-title" className="text-[13px] font-medium leading-[1.5] text-ink">
              学习热力图
            </h2>
            <span className="text-[12px] leading-[1.4] text-ink-subtle">{formatYearMonth(now)}</span>
          </div>
          <div className="mt-3">
            <Heatmap
              cells={heatCells}
              selectedDay={selectedDay}
              onSelectDay={(dayStart) =>
                setSelectedDay((prev) => (prev === dayStart ? null : dayStart))
              }
            />
          </div>
        </section>

        {selectedDay !== null ? (
          <section
            aria-labelledby="stats-day-detail-title"
            className="rounded-[10px] border border-line bg-surface p-4"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="stats-day-detail-title"
                className="text-[13px] font-medium leading-[1.5] text-ink"
              >
                当日专注记录
              </h2>
              <span
                data-testid="heat-selected-date"
                className="text-[12px] leading-[1.4] text-ink-subtle"
              >
                {formatDayLabel(selectedDay)}
              </span>
            </div>
            {selectedDayRecords.length === 0 ? (
              <p className="mt-3 text-[13px] leading-[1.5] text-ink-muted">当天暂无专注记录</p>
            ) : (
              <>
                <div className="mt-3 flex items-center gap-3 border-b border-line pb-1.5 text-[12px] leading-[1.4] text-ink-subtle">
                  <span className="flex-1">待办</span>
                  <span>时间</span>
                  <span className="w-9" aria-hidden="true" />
                </div>
                <ul className="divide-y divide-line">
                  {selectedDayRecords.map((record) => (
                    <li
                      key={record.id}
                      data-testid="day-record"
                      className="flex items-center gap-3 py-2"
                    >
                      <span className="min-w-0 flex-1 truncate text-[15px] leading-[1.5] text-ink">
                        {record.title}
                      </span>
                      <span className="shrink-0 text-[14px] leading-[1.5] tabular-nums text-ink-muted">
                        {formatDurationCN(record.durationSec)}
                      </span>
                      <button
                        type="button"
                        aria-label={`删除 ${record.title} 记录`}
                        onClick={() => focusStore.deleteRecord(record.id)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-ink-muted active:bg-danger-soft active:text-danger"
                      >
                        <Trash2 aria-hidden="true" size={18} strokeWidth={1.75} />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        ) : null}
      </div>
      <CustomRangeDialog
        open={pickerOpen}
        start={customStart || defaults.start}
        end={customEnd || defaults.end}
        onConfirm={handleCustomConfirm}
        onClose={() => setPickerOpen(false)}
      />
      <ManualRecordSheet
        open={manualOpen}
        todos={todos}
        today={toDateValue(now)}
        onConfirm={handleManualConfirm}
        onClose={() => setManualOpen(false)}
      />
    </div>
  )
}
