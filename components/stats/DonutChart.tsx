'use client'

import type { CSSProperties } from 'react'
import type { DistributionSlice } from '@/lib/stats'
import { formatDuration } from '@/lib/format'

export const CHART_COLORS = [
  '#1F5F5B',
  '#C1853A',
  '#54698A',
  '#9B4A3B',
  '#7C8B4F',
  '#A8A296',
] as const

const RADIUS = 56
const STROKE_WIDTH = 20
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function DonutChart({ slices }: { slices: DistributionSlice[] }) {
  const total = slices.reduce((sum, s) => sum + s.durationSec, 0)
  const label = `专注时长分布：${slices.map((s) => `${s.title} ${s.percent}%`).join('、')}`
  let cumulative = 0

  return (
    <div className="relative mx-auto h-[168px] w-[168px] shrink-0">
      <svg viewBox="0 0 160 160" role="img" aria-label={label} className="h-full w-full">
        <g transform="rotate(-90 80 80)">
          {slices.map((slice, index) => {
            const fraction = total > 0 ? slice.durationSec / total : 0
            const length = fraction * CIRCUMFERENCE
            const gap = Math.max(0, CIRCUMFERENCE - length)
            const offset = cumulative
            cumulative += length
            const style = {
              '--donut-c': `${CIRCUMFERENCE}`,
              '--donut-len': `${length}`,
              '--donut-gap': `${gap}`,
            } as CSSProperties
            return (
              <circle
                key={slice.title}
                className="donut-draw"
                cx="80"
                cy="80"
                r={RADIUS}
                fill="none"
                stroke={CHART_COLORS[index % CHART_COLORS.length]}
                strokeWidth={STROKE_WIDTH}
                strokeDasharray={`${length} ${gap}`}
                strokeDashoffset={-offset}
                style={style}
              />
            )
          })}
        </g>
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
      >
        <span className="text-[12px] leading-[1.4] text-ink-muted">总时长</span>
        <span className="font-mono text-[13px] font-medium leading-[1.4] tabular-nums text-ink">
          {formatDuration(total)}
        </span>
      </div>
    </div>
  )
}
