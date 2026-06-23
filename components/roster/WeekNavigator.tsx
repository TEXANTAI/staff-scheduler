'use client'

import { format, addWeeks, startOfWeek } from 'date-fns'

interface Props {
  weekStart: Date
  onWeekChange: (newWeekStart: Date) => void
}

export default function WeekNavigator({ weekStart, onWeekChange }: Props) {
  const label = `${format(weekStart, 'MMM d')} – ${format(addWeeks(weekStart, 1), 'MMM d, yyyy').replace(/^.*?,\s/, '')}`

  function goToCurrentWeek() {
    onWeekChange(startOfWeek(new Date(), { weekStartsOn: 1 }))
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => onWeekChange(addWeeks(weekStart, -1))}
        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        aria-label="Previous week"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      <button
        onClick={goToCurrentWeek}
        className="px-3 py-1.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors min-w-[180px] text-center"
      >
        {label}
      </button>

      <button
        onClick={() => onWeekChange(addWeeks(weekStart, 1))}
        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        aria-label="Next week"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
  )
}
