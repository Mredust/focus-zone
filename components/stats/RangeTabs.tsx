'use client'

import type { RangeKey } from '@/lib/stats'

const TABS: { key: RangeKey; label: string }[] = [
  { key: 'day', label: '日' },
  { key: 'week', label: '周' },
  { key: 'month', label: '月' },
  { key: 'custom', label: '自定义' },
]

type RangeTabsProps = {
  value: RangeKey
  onChange: (key: RangeKey) => void
}

export function RangeTabs({ value, onChange }: RangeTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="统计时间范围"
      className="inline-flex items-center rounded-full border border-line bg-surface p-0.5"
    >
      {TABS.map(({ key, label }) => {
        const active = value === key
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={`inline-flex h-9 items-center justify-center rounded-full px-4 text-[12px] leading-[1.4] transition-colors duration-150 ${
              active ? 'bg-accent-soft font-medium text-accent' : 'text-ink-subtle hover:text-ink'
            }`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
