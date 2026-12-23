'use client'

import type { CSSProperties } from 'react'
import type { DistributionSlice } from '@/lib/stats'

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
    <svg viewBox="0 0 160 160" role="img" aria-label={label} className="h-[190px] w-[190px]">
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
  )
}
