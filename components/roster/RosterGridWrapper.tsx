'use client'

import { useState } from 'react'
import RosterGrid from '@/components/roster/RosterGrid'
import type { Employee, ShiftTemplate, ScheduleWithDetails, PublicHoliday } from '@/lib/types'

interface Props {
  employees: Employee[]
  templates: ShiftTemplate[]
  initialSchedules: ScheduleWithDetails[]
  publicHolidays: PublicHoliday[]
  companyId: string
  weekStartStr: string
}

export default function RosterGridWrapper({
  employees, templates, initialSchedules, publicHolidays, companyId, weekStartStr,
}: Props) {
  const [weekStart, setWeekStart] = useState(() => new Date(weekStartStr))
  const [schedules, setSchedules] = useState<ScheduleWithDetails[]>(initialSchedules)

  async function handleWeekChange(newWeek: Date) {
    setWeekStart(newWeek)
    const wStr = newWeek.toISOString().slice(0, 10)
    const res = await fetch(`/api/schedules?week_start_date=${wStr}&company_id=${companyId}`)
    if (res.ok) setSchedules(await res.json())
  }

  return (
    <RosterGrid
      employees={employees}
      templates={templates}
      initialSchedules={schedules}
      publicHolidays={publicHolidays}
      companyId={companyId}
      weekStart={weekStart}
      onWeekChange={handleWeekChange}
    />
  )
}
