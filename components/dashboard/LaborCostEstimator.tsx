'use client'

import { useEffect, useState } from 'react'
import type { WeeklyLaborCost } from '@/lib/types'

interface Props {
  weekStartDate: string
  companyId: string
}

export default function LaborCostEstimator({ weekStartDate, companyId }: Props) {
  const [data, setData] = useState<WeeklyLaborCost | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/labor-cost?week_start_date=${weekStartDate}&company_id=${companyId}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [weekStartDate, companyId])

  return (
    <div>
      <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Labor Cost (MYR)</h3>
      {loading ? (
        <div className="text-slate-500 text-xs">Calculating…</div>
      ) : data ? (
        <div>
          <div className="text-2xl font-bold text-white mb-3">
            RM {data.total.toLocaleString('en-MY', { minimumFractionDigits: 2 })}
          </div>
          <div className="space-y-1.5">
            {data.per_employee.slice(0, 5).map(e => (
              <div key={e.employee_id} className="flex justify-between text-xs">
                <span className="text-slate-400 truncate flex-1 mr-2">{e.employee_name}</span>
                <span className="text-white font-mono">RM {e.total.toFixed(0)}</span>
              </div>
            ))}
            {data.per_employee.length > 5 && (
              <p className="text-[10px] text-slate-500">+{data.per_employee.length - 5} more</p>
            )}
          </div>
        </div>
      ) : (
        <div className="text-slate-500 text-xs">No published schedules</div>
      )}
    </div>
  )
}
