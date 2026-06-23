'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

interface Props {
  open: boolean
  onToggle: () => void
}

const NAV = [
  { href: '/dashboard', label: 'Roster', icon: '📅' },
  { href: '/dashboard/employees', label: 'Employees', icon: '👥' },
  { href: '/dashboard/requests', label: 'Requests', icon: '🔄' },
  { href: '/dashboard/settings', label: 'Settings', icon: '⚙️' },
]

export default function Sidebar({ open }: Props) {
  const pathname = usePathname()

  return (
    <aside
      className={`flex-shrink-0 bg-slate-900 border-r border-slate-800 transition-all duration-200 ${open ? 'w-52' : 'w-14'} flex flex-col`}
    >
      <div className="flex-1 py-4 space-y-1">
        {NAV.map(item => {
          const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 mx-2 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-blue-600/20 text-blue-400'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span className="text-base flex-shrink-0 w-6 text-center">{item.icon}</span>
              {open && <span className="truncate">{item.label}</span>}
            </Link>
          )
        })}
      </div>
    </aside>
  )
}
