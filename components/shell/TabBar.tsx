'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ListTodo, ChartPie, UserRound } from 'lucide-react'

const TABS = [
  { href: '/todos', label: '待办', Icon: ListTodo },
  { href: '/stats', label: '统计数据', Icon: ChartPie },
  { href: '/me', label: '我的', Icon: UserRound },
] as const

export function TabBar() {
  const pathname = usePathname() ?? ''
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname

  return (
    <nav
      aria-label="主导航"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-line bg-surface"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto flex h-[60px] max-w-[430px] items-stretch">
        {TABS.map(({ href, label, Icon }) => {
          const active = path === href || path.startsWith(`${href}/`)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-1 text-[12px] leading-[1.4] transition-colors duration-150 ${
                active ? 'font-medium text-accent' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {active ? (
                <span aria-hidden="true" className="absolute top-0 h-[2px] w-6 rounded-full bg-accent" />
              ) : null}
              <Icon aria-hidden="true" size={22} strokeWidth={1.75} />
              <span>{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
