'use client'

import type { HeatCell } from '@/lib/stats'

const EMPTY_BG = '#F0EEE8'

function cellStyle(minutes: number): { backgroundColor: string; color: string } {
  if (minutes <= 0) return { backgroundColor: EMPTY_BG, color: 'transparent' }
  if (minutes < 180) return { backgroundColor: '#CFE3DF', color: 'var(--color-ink)' }
  if (minutes < 360) return { backgroundColor: '#7DB5AF', color: 'var(--color-on-accent)' }
  return { backgroundColor: '#1F5F5B', color: 'var(--color-on-accent)' }
}

function formatHours(minutes: number): string {
  return `${(minutes / 60).toFixed(1)}h`
}

function cellLabel(cell: HeatCell, month: number): string {
  const base = `${month}月${cell.day}日`
  if (cell.minutes <= 0) return `${base} 无专注记录`
  const hours = Math.floor(cell.minutes / 60)
  const mins = cell.minutes % 60
  return `${base} ${hours > 0 ? `${hours}小时${mins}分` : `${mins}分`}`
}

type HeatmapProps = {
  cells: HeatCell[]
  selectedDay: number | null
  onSelectDay: (dayStart: number) => void
}

export function Heatmap({ cells, selectedDay, onSelectDay }: HeatmapProps) {
  const first = new Date(cells[0].dayStart)
  const offset = (first.getDay() + 6) % 7
  const month = first.getMonth() + 1

  const legend: { color: string; label: string }[] = [
    { color: EMPTY_BG, label: '少' },
    { color: '#CFE3DF', label: '' },
    { color: '#7DB5AF', label: '' },
    { color: '#1F5F5B', label: '多' },
  ]

  return (
    <div>
      <div className="grid grid-cols-7 gap-x-1.5 gap-y-2">
        {Array.from({ length: offset }, (_, i) => (
          <div key={`blank-${i}`} data-testid="heat-blank" aria-hidden="true" />
        ))}
        {cells.map((cell) => {
          const style = cellStyle(cell.minutes)
          const selected = selectedDay === cell.dayStart
          return (
            <button
              key={cell.dayStart}
              type="button"
              data-testid="heat-cell"
              aria-label={cellLabel(cell, month)}
              aria-pressed={selected}
              onClick={() => onSelectDay(cell.dayStart)}
              className="flex flex-col items-center gap-1 rounded-[8px] focus-visible:outline-accent"
            >
              <div
                className={`flex aspect-square w-full items-center justify-center rounded-[8px] text-[10px] font-medium leading-none tabular-nums ${
                  selected ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''
                }`}
                style={style}
              >
                {cell.minutes > 0 ? formatHours(cell.minutes) : ''}
              </div>
              <span
                className={`text-[10px] leading-none tabular-nums ${
                  selected ? 'font-semibold text-accent' : 'text-ink-subtle'
                }`}
              >
                {cell.day}
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] leading-none text-ink-subtle">
        <span>少</span>
        {legend.map((item, index) => (
          <span
            key={index}
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-[3px]"
            style={{ backgroundColor: item.color }}
          />
        ))}
        <span>多</span>
      </div>
    </div>
  )
}
