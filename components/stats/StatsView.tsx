'use client'

import Link from 'next/link'
import { useFocusState } from '@/lib/store'
import { summarize, summarizeDay, aggregateByTitle } from '@/lib/stats'
import { formatDuration, formatDayLabel, formatDateWithWeekday } from '@/lib/format'
import { DonutChart, CHART_COLORS } from './DonutChart'

export function StatsView() {
  const { hydrated, focusRecords } = useFocusState()
  const now = Date.now()
  const total = summarize(focusRecords)
  const today = summarizeDay(focusRecords, now)
  const slices = aggregateByTitle(focusRecords)

  const header = (
    <header className="px-4 pt-6">
      <h1 className="font-serif text-[22px] font-semibold leading-[1.3] text-ink">统计数据</h1>
      {hydrated ? (
        <p className="mt-1 text-[13px] leading-[1.5] text-ink-muted">{formatDateWithWeekday(now)}</p>
      ) : (
        <p aria-hidden="true" className="mt-1 h-[20px]" />
      )}
    </header>
  )

  if (!hydrated) {
    return (
      <div>
        {header}
        <div className="px-4 pt-4">
          <div aria-hidden="true" className="h-28 rounded-[4px] border border-line bg-surface" />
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
          className="rounded-[4px] border border-line bg-surface p-4"
        >
          <h2 id="stats-total-title" className="text-[13px] leading-[1.5] text-ink-muted">
            累计专注
          </h2>
          <div className="mt-1 font-serif text-[36px] font-semibold leading-[1.15] tabular-nums text-ink">
            {formatDuration(total.totalSec)}
          </div>
          <p className="mt-1 text-[13px] leading-[1.5] text-ink-muted">共 {total.count} 次</p>
        </section>

        <section
          aria-labelledby="stats-today-title"
          className="rounded-[4px] border border-line bg-surface p-4"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="stats-today-title" className="text-[13px] leading-[1.5] text-ink-muted">
              今日专注
            </h2>
            <span className="text-[12px] leading-[1.4] text-ink-subtle">{formatDayLabel(now)}</span>
          </div>
          <div className="mt-1 font-serif text-[36px] font-semibold leading-[1.15] tabular-nums text-ink">
            {formatDuration(today.totalSec)}
          </div>
          <p className="mt-1 text-[13px] leading-[1.5] text-ink-muted">今天 {today.count} 次</p>
        </section>

        <section
          aria-labelledby="stats-dist-title"
          className="rounded-[4px] border border-line bg-surface p-4"
        >
          <h2 id="stats-dist-title" className="text-[13px] font-medium leading-[1.5] text-ink-muted">
            专注时长分布
          </h2>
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
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-4">
              <DonutChart slices={slices} />
              <ul className="flex min-w-[140px] flex-1 flex-col gap-2">
                {slices.map((slice, index) => (
                  <li key={slice.title} className="flex items-center gap-2 text-[13px] leading-[1.5]">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                    />
                    <span className="min-w-0 flex-1 truncate text-ink">{slice.title}</span>
                    <span className="shrink-0 font-mono tabular-nums text-ink-muted">
                      {formatDuration(slice.durationSec)}
                    </span>
                    <span
                      data-testid="legend-percent"
                      className="w-9 shrink-0 text-right font-mono tabular-nums text-ink"
                    >
                      {slice.percent}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
