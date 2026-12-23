'use client'

import type { DailyPoint } from '@/lib/stats'
import { formatShortDay } from '@/lib/format'

const W = 320
const H = 190
const PAD = { top: 26, right: 14, bottom: 30, left: 40 }

function niceStep(raw: number): number {
  if (raw <= 0) return 1
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)))
  const normalized = raw / magnitude
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return nice * magnitude
}

export function DailyLineChart({ points }: { points: DailyPoint[] }) {
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const maxMinutes = points.reduce((max, p) => Math.max(max, p.minutes), 0)
  let tickStep: number
  let axisMax: number
  if (maxMinutes <= 10) {
    tickStep = 5
    axisMax = 10
  } else {
    tickStep = niceStep(maxMinutes / 3)
    axisMax = Math.ceil(maxMinutes / tickStep) * tickStep
  }
  const tickValues: number[] = []
  for (let v = 0; v <= axisMax; v += tickStep) tickValues.push(v)

  const step = points.length > 1 ? plotW / (points.length - 1) : 0
  const coords = points.map((p, i) => ({
    point: p,
    x: points.length > 1 ? PAD.left + i * step : PAD.left + plotW / 2,
    y: PAD.top + plotH * (1 - Math.min(1, p.minutes / axisMax)),
  }))
  const linePoints = coords.map((c) => `${c.x.toFixed(2)},${c.y.toFixed(2)}`).join(' ')
  const label = `每日专注趋势（分钟）：${points
    .map((p) => `${formatShortDay(p.dayStart)} ${p.minutes} 分钟`)
    .join('、')}`

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full">
      {tickValues.map((value) => {
        const y = PAD.top + plotH * (1 - value / axisMax)
        return (
          <g key={value}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y}
              y2={y}
              stroke="var(--color-line)"
              strokeWidth={1}
              strokeDasharray={value === 0 ? undefined : '3 3'}
            />
            <text
              x={PAD.left - 6}
              y={y + 3}
              textAnchor="end"
              fontSize={10}
              fill="var(--color-ink-subtle)"
            >
              {value}
            </text>
          </g>
        )
      })}
      <text
        x={PAD.left - 6}
        y={PAD.top - 12}
        textAnchor="end"
        fontSize={10}
        fill="var(--color-ink-subtle)"
      >
        分钟
      </text>
      {coords.map((c) => (
        <text
          key={c.point.dayStart}
          x={c.x}
          y={H - 8}
          textAnchor="middle"
          fontSize={10}
          fill="var(--color-ink-subtle)"
        >
          {formatShortDay(c.point.dayStart)}
        </text>
      ))}
      <polyline
        data-testid="daily-line"
        points={linePoints}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {coords.map((c) => (
        <circle
          key={c.point.dayStart}
          data-testid="daily-dot"
          cx={c.x}
          cy={c.y}
          r={3}
          fill="var(--color-accent)"
          stroke="var(--color-surface)"
          strokeWidth={1.5}
        />
      ))}
    </svg>
  )
}
