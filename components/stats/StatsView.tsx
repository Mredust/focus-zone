'use client'

import Link from 'next/link'
import { useFocusState } from '@/lib/store'
import { summarize, summarizeDay, aggregateByTitle, averageDailySec } from '@/lib/stats'
import {
  durationParts,
  formatDateWithWeekday,
  formatDayLabel,
  formatDuration,
  formatDurationCN,
} from '@/lib/format'
import { DonutChart, CHART_COLORS } from './DonutChart'

function DurationValue({ sec, testId }: { sec: number; testId: string }) {
  const { hours, minutes } = durationParts(sec)
  return (
    <dd
      data-testid={testId}
      className="mt-1 flex flex-wrap items-baseline font-serif text-[22px] font-semibold leading-[1.2] tabular-nums text-accent"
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

export function StatsView() {
  const { hydrated, focusRecords } = useFocusState()
  const now = Date.now()
  const total = summarize(focusRecords)
  const today = summarizeDay(focusRecords, now)
  const avg = averageDailySec(focusRecords)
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
          <dl className="mt-3 grid grid-cols-3 gap-2">
            <div>
              <dt className="text-[12px] leading-[1.4] text-ink-muted">次数</dt>
              <dd
                data-testid="total-count"
                className="mt-1 font-serif text-[28px] font-semibold leading-[1.15] tabular-nums text-accent"
              >
                {total.count}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] leading-[1.4] text-ink-muted">时长</dt>
              <DurationValue sec={total.totalSec} testId="total-duration" />
            </div>
            <div>
              <dt className="text-[12px] leading-[1.4] text-ink-muted">日均时长</dt>
              <DurationValue sec={avg} testId="total-avg" />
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
            <div>
              <dt className="text-[12px] leading-[1.4] text-ink-muted">次数</dt>
              <dd
                data-testid="today-count"
                className="mt-1 font-serif text-[28px] font-semibold leading-[1.15] tabular-nums text-accent"
              >
                {today.count}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] leading-[1.4] text-ink-muted">时长</dt>
              <DurationValue sec={today.totalSec} testId="today-duration" />
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="stats-dist-title"
          className="rounded-[10px] border border-line bg-surface p-4"
        >
          <h2 id="stats-dist-title" className="text-[13px] font-medium leading-[1.5] text-ink">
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
            <>
              <div className="mt-3 flex justify-center">
                <DonutChart slices={slices} />
              </div>
              <p className="mt-3 text-center text-[13px] leading-[1.5] text-ink-muted">
                总计{' '}
                <span data-testid="dist-total" className="font-medium text-ink">
                  {formatDurationCN(total.totalSec)}
                </span>
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
                {slices.map((slice, index) => (
                  <li key={slice.title} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] leading-[1.5] text-ink">{slice.title}</p>
                      <p className="font-mono text-[11px] leading-[1.4] tabular-nums text-ink-muted">
                        {formatDuration(slice.durationSec)}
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
      </div>
    </div>
  )
}
