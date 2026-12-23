'use client'

import type { DistributionSlice } from '@/lib/stats'
import { formatDurationCN } from '@/lib/format'

export const CHART_COLORS = [
  '#F58A9B',
  '#7FC8C2',
  '#C9F0F0',
  '#F7C59F',
  '#C3B1E1',
  '#F6E6A2',
] as const

const VIEW_W = 360
const VIEW_H = 200
const CX = 180
const CY = 100
const R = 72
const LEADER_OUT = R + 12
const ELBOW = 14
const LABEL_GAP = 4
const LABEL_SPACING = 18
const LABEL_TOP = 16
const LABEL_BOTTOM = 184
const INSIDE_MIN_SPAN = 20

function polar(radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) }
}

function sectorPath(startAngle: number, endAngle: number): string {
  const start = polar(R, startAngle)
  const end = polar(R, endAngle)
  const largeArc = endAngle - startAngle > 180 ? 1 : 0
  return [
    `M ${CX} ${CY}`,
    `L ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${R} ${R} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    'Z',
  ].join(' ')
}

function truncateInsideTitle(title: string): string {
  const chars = [...title]
  return chars.length > 4 ? `${chars.slice(0, 3).join('')}…` : title
}

type LabelItem = {
  slice: DistributionSlice
  index: number
  startAngle: number
  span: number
  side: 'left' | 'right'
  anchorX: number
  baseY: number
  labelY: number
  p0: { x: number; y: number }
  p1: { x: number; y: number }
  inside: { x: number; y: number } | null
}

function computeLayout(slices: DistributionSlice[], total: number): LabelItem[] {
  let angle = 0
  const single = slices.length === 1
  const items: LabelItem[] = slices.map((slice, index) => {
    const span = total > 0 ? (slice.durationSec / total) * 360 : 0
    const startAngle = angle
    angle += span
    const midAngle = single ? 90 : startAngle + span / 2
    const rad = ((midAngle - 90) * Math.PI) / 180
    const side: 'left' | 'right' = single || Math.cos(rad) >= 0 ? 'right' : 'left'
    const p1 = polar(LEADER_OUT, midAngle)
    let inside: { x: number; y: number } | null = null
    if (single) inside = { x: CX, y: CY }
    else if (span >= INSIDE_MIN_SPAN) inside = polar(R * 0.62, midAngle)
    return {
      slice,
      index,
      startAngle,
      span,
      side,
      anchorX: p1.x + (side === 'right' ? ELBOW : -ELBOW),
      baseY: p1.y,
      labelY: p1.y,
      p0: polar(R + 1, midAngle),
      p1,
      inside,
    }
  })

  for (const side of ['left', 'right'] as const) {
    const group = items.filter((item) => item.side === side).sort((a, b) => a.baseY - b.baseY)
    for (let i = 0; i < group.length; i++) {
      const minY = i === 0 ? LABEL_TOP : group[i - 1].labelY + LABEL_SPACING
      group[i].labelY = Math.max(group[i].baseY, minY)
    }
    const last = group[group.length - 1]
    if (last && last.labelY > LABEL_BOTTOM) {
      const overflow = last.labelY - LABEL_BOTTOM
      for (const item of group) item.labelY -= overflow
    }
    if (group.length > 0 && group[0].labelY < LABEL_TOP) {
      group[0].labelY = LABEL_TOP
      for (let i = 1; i < group.length; i++) {
        group[i].labelY = Math.max(group[i].labelY, group[i - 1].labelY + LABEL_SPACING)
      }
    }
  }

  return items
}

export function PieChart({ slices }: { slices: DistributionSlice[] }) {
  const total = slices.reduce((sum, s) => sum + s.durationSec, 0)
  const label = `专注时长分布：${slices.map((s) => `${s.title} ${s.percent}%`).join('、')}`
  const items = computeLayout(slices, total)
  const single = slices.length === 1

  return (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label={label} className="h-auto w-full">
      {items.map((item) => {
        const color = CHART_COLORS[item.index % CHART_COLORS.length]
        const textAnchor = item.side === 'right' ? 'start' : 'end'
        const textX = item.anchorX + (item.side === 'right' ? LABEL_GAP : -LABEL_GAP)
        return (
          <g key={`${item.slice.title}-${item.index}`}>
            {single ? (
              <circle data-testid="pie-sector" cx={CX} cy={CY} r={R} fill={color} />
            ) : (
              <path
                data-testid="pie-sector"
                d={sectorPath(item.startAngle, item.startAngle + item.span)}
                fill={color}
                stroke="var(--color-surface)"
                strokeWidth={1.5}
                strokeLinejoin="round"
              />
            )}
            <path
              d={`M ${item.p0.x.toFixed(2)} ${item.p0.y.toFixed(2)} L ${item.p1.x.toFixed(2)} ${item.p1.y.toFixed(2)} L ${item.anchorX.toFixed(2)} ${item.labelY.toFixed(2)}`}
              fill="none"
              stroke="var(--color-ink-muted)"
              strokeWidth={1}
              strokeLinejoin="round"
            />
            {item.inside ? (
              <text
                x={item.inside.x}
                y={item.inside.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={12}
                fontWeight={300}
                fill="var(--color-ink)"
              >
                {truncateInsideTitle(item.slice.title)}
              </text>
            ) : null}
            <text
              x={textX}
              y={item.labelY + 4}
              textAnchor={textAnchor}
              fontSize={11}
              fill="var(--color-ink-muted)"
            >
              {formatDurationCN(item.slice.durationSec)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
