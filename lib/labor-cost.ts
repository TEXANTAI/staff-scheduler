import type { Employee, ScheduleWithDetails, PublicHoliday, LaborCostBreakdown, WeeklyLaborCost } from '@/lib/types'
import { shiftDurationHours } from '@/lib/overtime'

export function calcWeeklyCost(
  employee: Employee,
  schedules: ScheduleWithDetails[],
  publicHolidays: PublicHoliday[],
  allWeekDates: string[] // all 7 dates of the week to identify rest days
): LaborCostBreakdown {
  const phDates = new Set(publicHolidays.map(h => h.holiday_date))
  const workedDates = new Set(schedules.map(s => s.schedule_date))
  const restDayDates = new Set(allWeekDates.filter(d => !workedDates.has(d)))

  const rate = employee.hourly_rate ?? 0
  let regularTotal = 0
  let overtimeTotal = 0
  let restDayTotal = 0
  let phTotal = 0

  // Accumulate non-PH hours to split regular / OT
  let nonPhHours = 0
  const phHours: { date: string; hours: number }[] = []
  const rdHours: { date: string; hours: number }[] = []

  for (const s of schedules) {
    if (!s.shift_template) continue
    const hours = shiftDurationHours(s.shift_template, s.schedule_date)

    if (phDates.has(s.schedule_date)) {
      phHours.push({ date: s.schedule_date, hours })
    } else if (restDayDates.has(s.schedule_date)) {
      rdHours.push({ date: s.schedule_date, hours })
    } else {
      nonPhHours += hours
    }
  }

  // Split regular vs overtime
  const regular = Math.min(nonPhHours, 48)
  const overtime = Math.max(0, nonPhHours - 48)

  regularTotal = regular * rate * 1.0
  overtimeTotal = overtime * rate * 1.5
  restDayTotal = rdHours.reduce((sum, r) => sum + r.hours, 0) * rate * 2.0
  phTotal = phHours.reduce((sum, r) => sum + r.hours, 0) * rate * 3.0

  return {
    employee_id: employee.id,
    employee_name: employee.preferred_name ?? employee.full_name,
    regular: regularTotal,
    overtime: overtimeTotal,
    rest_day: restDayTotal,
    public_holiday: phTotal,
    total: regularTotal + overtimeTotal + restDayTotal + phTotal,
  }
}

export function calcCompanyWeeklyCost(
  employees: Employee[],
  schedulesByEmployee: Map<string, ScheduleWithDetails[]>,
  publicHolidays: PublicHoliday[],
  weekStartDate: string
): WeeklyLaborCost {
  const allWeekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStartDate)
    d.setDate(d.getDate() + i)
    return d.toISOString().slice(0, 10)
  })

  const perEmployee: LaborCostBreakdown[] = employees.map(emp => {
    const schedules = schedulesByEmployee.get(emp.id) ?? []
    return calcWeeklyCost(emp, schedules, publicHolidays, allWeekDates)
  })

  return {
    total: perEmployee.reduce((sum, e) => sum + e.total, 0),
    currency: 'MYR',
    per_employee: perEmployee,
    week_start_date: weekStartDate,
  }
}
