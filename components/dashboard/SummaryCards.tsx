'use client'

import { useState } from 'react'
import { useRealtime } from '@/hooks/useRealtime'

interface Stats {
  totalEmployees: number
  scheduledThisWeek: number
  openShifts: number
  pendingRequests: number
}

interface Props {
  initial: Stats
  companyId: string
  weekStartDate: string
}

export default function SummaryCards({ initial, companyId, weekStartDate }: Props) {
  const [stats, setStats] = useState<Stats>(initial)

  async function refresh() {
    const [schedRes, reqRes] = await Promise.all([
      fetch(`/api/coverage?week_start_date=${weekStartDate}&company_id=${companyId}`),
      fetch(`/api/swap-requests`),
    ])
    if (schedRes.ok && reqRes.ok) {
      const coverage = await schedRes.json()
      const swaps = await reqRes.json()
      const openShifts = coverage.filter((c: { required: number; scheduled: number }) => c.required > 0 && c.scheduled < c.required).length
      const pendingRequests = swaps.filter((s: { status: string }) => s.status === 'pending').length
      setStats(prev => ({ ...prev, openShifts, pendingRequests }))
    }
  }

  useRealtime('schedules', { company_id: companyId }, refresh)
  useRealtime('swap_requests', { company_id: companyId }, refresh)

  const cards = [
    { label: 'Total Employees', value: stats.totalEmployees, icon: '👥', color: 'text-blue-400' },
    { label: 'Scheduled This Week', value: stats.scheduledThisWeek, icon: '📅', color: 'text-green-400' },
    { label: 'Open Shifts', value: stats.openShifts, icon: '⚠️', color: stats.openShifts > 0 ? 'text-red-400' : 'text-slate-400' },
    { label: 'Pending Requests', value: stats.pendingRequests, icon: '🔄', color: stats.pendingRequests > 0 ? 'text-yellow-400' : 'text-slate-400' },
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(card => (
        <div key={card.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xl">{card.icon}</span>
            <span className="text-xs text-slate-400 font-medium">{card.label}</span>
          </div>
          <div className={`text-3xl font-bold ${card.color}`}>{card.value}</div>
        </div>
      ))}
    </div>
  )
}
