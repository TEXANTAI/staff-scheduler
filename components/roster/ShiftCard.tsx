'use client'

import type { ScheduleWithDetails } from '@/lib/types'

interface Props {
  schedule: ScheduleWithDetails
  isPending?: boolean
  isDragging?: boolean
  onRemove?: (employeeId: string, date: string) => void
}

export default function ShiftCard({ schedule, isPending, isDragging, onRemove }: Props) {
  const tmpl = schedule.shift_template
  if (!tmpl) return null

  const color = tmpl.color ?? '#3B82F6'

  return (
    <div
      className={`relative group rounded-md px-2 py-1.5 text-xs font-medium transition-all select-none ${
        isDragging ? 'shadow-lg scale-105 opacity-90' : ''
      } ${isPending ? 'ring-2 ring-yellow-400/60' : ''}`}
      style={{ backgroundColor: `${color}22`, borderLeft: `3px solid ${color}` }}
    >
      <div className="font-semibold truncate" style={{ color }}>
        {tmpl.name}
      </div>
      <div className="text-slate-400 text-[10px]">
        {tmpl.start_time.slice(0, 5)} – {tmpl.end_time.slice(0, 5)}
        {tmpl.crosses_midnight ? '+' : ''}
      </div>

      {isPending && (
        <span className="absolute top-0.5 right-0.5 text-yellow-400 text-[10px]" title="Swap pending">⇄</span>
      )}

      {onRemove && (
        <button
          onClick={e => { e.stopPropagation(); onRemove(schedule.employee_id, schedule.schedule_date) }}
          className="absolute top-0.5 right-0.5 hidden group-hover:flex items-center justify-center w-4 h-4 rounded-full bg-slate-700 text-slate-300 hover:bg-red-600 hover:text-white text-[10px] leading-none"
          aria-label="Remove shift"
        >
          ×
        </button>
      )}
    </div>
  )
}
