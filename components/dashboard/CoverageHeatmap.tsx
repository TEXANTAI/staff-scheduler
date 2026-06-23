'use client'

import type { CoverageCell } from '@/lib/types'

interface Props {
  cells: CoverageCell[]
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function cellColor(ratio: number): string {
  if (ratio >= 1) return '#22C55E'
  if (ratio >= 0.7) return '#F59E0B'
  return '#EF4444'
}

export default function CoverageHeatmap({ cells }: Props) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Coverage</h3>
      <div className="grid grid-cols-7 gap-1">
        {DAYS.map((day, i) => {
          const cell = cells[i]
          const color = cell ? cellColor(cell.ratio) : '#334155'
          return (
            <div key={day} className="flex flex-col items-center gap-1">
              <div
                className="w-full rounded-md h-8 flex items-center justify-center text-[10px] font-bold"
                style={{ backgroundColor: `${color}22`, color }}
                title={cell ? `${cell.scheduled}/${cell.required}` : ''}
              >
                {cell ? `${cell.scheduled}/${cell.required}` : '–'}
              </div>
              <span className="text-[9px] text-slate-500">{day}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
