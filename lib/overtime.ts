import type { ShiftTemplate, ScheduleWithDetails, PublicHoliday, OvertimeResult, Violation } from '@/lib/types'

// ─── Shift window math ────────────────────────────────────────────────────────

function parseTime(hhmm: string): { hours: number; minutes: number } {
  const [h, m] = hhmm.split(':').map(Number)
  return { hours: h, minutes: m }
}

export function computeShiftWindow(
  shift: Pick<ShiftTemplate, 'start_time' | 'end_time' | 'crosses_midnight'>,
  startDate: string // YYYY-MM-DD
): { start: Date; end: Date } {
  const base = new Date(startDate + 'T00:00:00')

  const s = parseTime(shift.start_time)
  const start = new Date(base)
  start.setHours(s.hours, s.minutes, 0, 0)

  const e = parseTime(shift.end_time)
  const end = new Date(base)
  end.setHours(e.hours, e.minutes, 0, 0)

  if (shift.crosses_midnight) {
    end.setDate(end.getDate() + 1)
  }

  return { start, end }
}

export function shiftDurationHours(
  shift: Pick<ShiftTemplate, 'start_time' | 'end_time' | 'crosses_midnight' | 'break_minutes'>,
  date: string
): number {
  const { start, end } = computeShiftWindow(shift, date)
  const totalMs = end.getTime() - start.getTime()
  const breakMs = (shift.break_minutes ?? 0) * 60 * 1000
  return Math.max(0, (totalMs - breakMs) / 3_600_000)
}

export function checkRestGap(
  lastShiftEnd: Date | null,
  nextShift: Pick<ShiftTemplate, 'start_time' | 'end_time' | 'crosses_midnight'>,
  nextDate: string,
  minRestHours: number
): boolean {
  if (!lastShiftEnd) return true
  const { start } = computeShiftWindow(nextShift, nextDate)
  const gapHours = (start.getTime() - lastShiftEnd.getTime()) / 3_600_000
  return gapHours >= minRestHours
}

// ─── Violation detection ──────────────────────────────────────────────────────

function countMaxConsecutiveDays(sortedDates: string[]): number {
  if (sortedDates.length === 0) return 0
  let max = 1
  let streak = 1
  for (let i = 1; i < sortedDates.length; i++) {
    const prev = new Date(sortedDates[i - 1])
    const curr = new Date(sortedDates[i])
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86_400_000)
    if (diffDays === 1) {
      streak++
      max = Math.max(max, streak)
    } else {
      streak = 1
    }
  }
  return max
}

export function detectViolations(
  schedules: ScheduleWithDetails[],
  publicHolidays: PublicHoliday[]
): OvertimeResult[] {
  const phDates = new Set(publicHolidays.map(h => h.holiday_date))

  // Group by employee
  const byEmployee = new Map<string, ScheduleWithDetails[]>()
  for (const s of schedules) {
    const existing = byEmployee.get(s.employee_id) ?? []
    existing.push(s)
    byEmployee.set(s.employee_id, existing)
  }

  const results: OvertimeResult[] = []

  for (const [employeeId, empSchedules] of byEmployee) {
    if (!empSchedules[0].shift_template) continue

    // Sort by computed start datetime
    const sorted = empSchedules
      .filter((s: ScheduleWithDetails) => s.shift_template)
      .sort((a: ScheduleWithDetails, b: ScheduleWithDetails) => {
        const wa = computeShiftWindow(a.shift_template!, a.schedule_date)
        const wb = computeShiftWindow(b.shift_template!, b.schedule_date)
        return wa.start.getTime() - wb.start.getTime()
      })

    const violations: Violation[] = []
    const dailyHours = new Map<string, number>()
    let weeklyTotal = 0
    let regularHours = 0
    let overtimeHours = 0
    const restDayHours = 0
    let publicHolidayHours = 0
    let prevEnd: Date | null = null

    const minRest = 8 // fallback; ideally pulled from employee record

    for (const s of sorted) {
      if (!s.shift_template) continue
      const hours = shiftDurationHours(s.shift_template, s.schedule_date)
      const { start, end } = computeShiftWindow(s.shift_template, s.schedule_date)

      // Rest gap check
      if (prevEnd) {
        const gapHours = (start.getTime() - prevEnd.getTime()) / 3_600_000
        if (gapHours < minRest) {
          violations.push({
            type: 'rest_violation',
            employee_id: employeeId,
            date: s.schedule_date,
            detail: `Only ${gapHours.toFixed(1)}h rest before this shift`,
          })
        }
      }
      prevEnd = end

      // Daily hours
      const prev = dailyHours.get(s.schedule_date) ?? 0
      dailyHours.set(s.schedule_date, prev + hours)
      if (prev + hours > 8) {
        violations.push({
          type: 'daily_ot',
          employee_id: employeeId,
          date: s.schedule_date,
          detail: `${(prev + hours).toFixed(1)}h on this day`,
        })
      }

      // Categorize hours
      if (phDates.has(s.schedule_date)) {
        publicHolidayHours += hours
      } else {
        weeklyTotal += hours
      }
    }

    // Weekly OT
    if (weeklyTotal > 48) {
      violations.push({ type: 'weekly_ot', employee_id: employeeId, detail: `${weeklyTotal.toFixed(1)}h this week` })
    }
    regularHours = Math.min(weeklyTotal, 48)
    overtimeHours = Math.max(0, weeklyTotal - 48)

    // Consecutive days
    const sortedDates = Array.from(new Set(sorted.map((s: ScheduleWithDetails) => s.schedule_date))).sort()
    const streak = countMaxConsecutiveDays(sortedDates)
    if (streak >= 7) {
      violations.push({ type: 'no_rest_day', employee_id: employeeId, detail: '7 consecutive working days' })
    } else if (streak >= 6) {
      violations.push({ type: 'consecutive_days_warning', employee_id: employeeId, detail: `${streak} consecutive days` })
    }

    results.push({
      employee_id: employeeId,
      regular_hours: regularHours,
      overtime_hours: overtimeHours,
      rest_day_hours: restDayHours,
      public_holiday_hours: publicHolidayHours,
      violations,
    })
  }

  return results
}
