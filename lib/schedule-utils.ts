import { createSupabaseServerClient } from '@/lib/supabase-server'
import { computeShiftWindow, shiftDurationHours, checkRestGap } from '@/lib/overtime'
import type { Employee, ShiftTemplate, ShiftRule, Violation } from '@/lib/types'

function addDays(date: string, days: number): string {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function expandDateRange(start: string, end: string): string[] {
  const dates: string[] = []
  let cur = start
  while (cur <= end) {
    dates.push(cur)
    cur = addDays(cur, 1)
  }
  return dates
}

// day_of_week: 0=Mon … 6=Sun (matching the DB convention in the schema)
function dateToDayOfWeek(dateStr: string): number {
  const jsDay = new Date(dateStr).getDay() // 0=Sun … 6=Sat
  return jsDay === 0 ? 6 : jsDay - 1       // convert to 0=Mon … 6=Sun
}

// ─── Auto-schedule ─────────────────────────────────────────────────────────────

export async function autoScheduleWeek(
  weekStartDate: string,
  companyId: string
): Promise<{ inserted: number; violations: Violation[] }> {
  const supabase = createSupabaseServerClient()
  const weekEndDate = addDays(weekStartDate, 6)
  const weekDates = expandDateRange(weekStartDate, weekEndDate)

  // Fetch all data in parallel
  const [
    { data: employees },
    ,
    { data: timeOffRows },
    { data: shiftTemplates },
    { data: shiftRules },
    { data: existingSchedules },
  ] = await Promise.all([
    supabase.from('employees').select('*').eq('company_id', companyId).eq('is_active', true),
    Promise.resolve({ data: null }), // availability fetched after employees load
    supabase.from('time_off_requests').select('*')
      .eq('company_id', companyId).eq('status', 'approved')
      .lte('start_date', weekEndDate).gte('end_date', weekStartDate),
    supabase.from('shift_templates').select('*').eq('company_id', companyId).eq('is_active', true),
    supabase.from('shift_rules').select('*').eq('company_id', companyId).eq('is_active', true),
    supabase.from('schedules').select('*, shift_templates(*)')
      .eq('company_id', companyId).gte('schedule_date', weekStartDate).lte('schedule_date', weekEndDate),
  ])

  if (!employees?.length || !shiftTemplates?.length || !shiftRules?.length) {
    return { inserted: 0, violations: [{ type: 'understaffed', detail: 'No employees, templates, or rules found' }] }
  }

  const employeeIds = employees.map(e => e.id)

  // Fetch availability separately now that we have employee ids
  const { data: avail } = await supabase
    .from('availability').select('*').in('employee_id', employeeIds)

  // Build lookup maps
  const timeOffByEmployee = new Map<string, Set<string>>()
  for (const to of timeOffRows ?? []) {
    const dates = expandDateRange(to.start_date, to.end_date)
    const set = timeOffByEmployee.get(to.employee_id) ?? new Set()
    dates.forEach(d => set.add(d))
    timeOffByEmployee.set(to.employee_id, set)
  }

  const availByEmployee = new Map<string, Map<number, { is_available: boolean; preferred_shift_id: string | null }>>()
  for (const a of avail ?? []) {
    const empMap = availByEmployee.get(a.employee_id) ?? new Map()
    empMap.set(a.day_of_week, { is_available: a.is_available, preferred_shift_id: a.preferred_shift_id })
    availByEmployee.set(a.employee_id, empMap)
  }

  const templateMap = new Map<string, ShiftTemplate>((shiftTemplates ?? []).map(t => [t.id, t]))

  // Seed weekly hours from existing schedules
  const weeklyHoursWorked = new Map<string, number>()
  const assignedDates = new Map<string, Set<string>>()
  const lastShiftEnd = new Map<string, Date | null>()

  for (const emp of employees) {
    weeklyHoursWorked.set(emp.id, 0)
    assignedDates.set(emp.id, new Set())
    lastShiftEnd.set(emp.id, null)
  }

  for (const s of existingSchedules ?? []) {
    const tmpl = (s as { shift_templates?: ShiftTemplate }).shift_templates ?? null
    if (!tmpl) continue
    const hours = shiftDurationHours(tmpl, s.schedule_date)
    weeklyHoursWorked.set(s.employee_id, (weeklyHoursWorked.get(s.employee_id) ?? 0) + hours)
    assignedDates.get(s.employee_id)?.add(s.schedule_date)
    const { end } = computeShiftWindow(tmpl, s.schedule_date)
    const prev = lastShiftEnd.get(s.employee_id)
    if (!prev || end > prev) lastShiftEnd.set(s.employee_id, end)
  }

  const draftSchedules: {
    company_id: string; employee_id: string; shift_template_id: string;
    schedule_date: string; is_published: boolean
  }[] = []
  const violations: Violation[] = []

  // Main scheduling loop
  for (const date of weekDates) {
    const dow = dateToDayOfWeek(date)

    // Get rules applying to this day
    const rulesForDay = (shiftRules ?? []).filter(r => r.applies_to_days.includes(dow))

    // Group rules by shift_template_id
    const rulesByTemplate = new Map<string, ShiftRule[]>()
    for (const rule of rulesForDay) {
      const existing = rulesByTemplate.get(rule.shift_template_id) ?? []
      existing.push(rule)
      rulesByTemplate.set(rule.shift_template_id, existing)
    }

    for (const [templateId, rules] of Array.from(rulesByTemplate.entries())) {
      const template = templateMap.get(templateId)
      if (!template) continue
      const shiftHours = shiftDurationHours(template, date)

      for (const rule of rules) {
        // Build candidates
        const candidates = employees.filter(emp => {
          // Department match
          if (rule.department && emp.department !== rule.department) return false
          // Role requirement
          if (rule.required_role && emp.role !== rule.required_role) return false
          // Time off
          if (timeOffByEmployee.get(emp.id)?.has(date)) return false
          // Already assigned today
          if (assignedDates.get(emp.id)?.has(date)) return false
          // Availability
          const avl = availByEmployee.get(emp.id)?.get(dow)
          if (avl && !avl.is_available) return false
          // Weekly hours cap
          const currentHours = weeklyHoursWorked.get(emp.id) ?? 0
          if (currentHours + shiftHours > emp.max_hours_per_week) return false
          // Rest gap
          const lastEnd = lastShiftEnd.get(emp.id) ?? null
          if (!checkRestGap(lastEnd, template, date, emp.min_rest_hours_between_shifts)) return false
          return true
        })

        // Sort: preferred shift first, then fewest hours
        candidates.sort((a, b) => {
          const aPreferred = availByEmployee.get(a.id)?.get(dow)?.preferred_shift_id === templateId ? 1 : 0
          const bPreferred = availByEmployee.get(b.id)?.get(dow)?.preferred_shift_id === templateId ? 1 : 0
          if (bPreferred !== aPreferred) return bPreferred - aPreferred
          return (weeklyHoursWorked.get(a.id) ?? 0) - (weeklyHoursWorked.get(b.id) ?? 0)
        })

        // Assign
        let filled = 0
        for (const emp of candidates) {
          if (filled >= rule.min_staff_count) break

          draftSchedules.push({
            company_id: companyId,
            employee_id: emp.id,
            shift_template_id: templateId,
            schedule_date: date,
            is_published: false,
          })

          weeklyHoursWorked.set(emp.id, (weeklyHoursWorked.get(emp.id) ?? 0) + shiftHours)
          assignedDates.get(emp.id)?.add(date)
          const { end } = computeShiftWindow(template, date)
          lastShiftEnd.set(emp.id, end)
          filled++
        }

        if (filled < rule.min_staff_count) {
          violations.push({
            type: 'understaffed',
            shift_template_id: templateId,
            date,
            detail: `Filled ${filled}/${rule.min_staff_count} for ${template.name} on ${date}`,
          })
        }
      }
    }
  }

  // Consecutive days check
  for (const emp of employees) {
    const dates = Array.from(assignedDates.get(emp.id) ?? []).sort()
    if (dates.length === 7) {
      violations.push({ type: 'no_rest_day', employee_id: emp.id, detail: 'No rest day this week' })
    }
  }

  // Batch insert (skip conflicts with existing assignments)
  if (draftSchedules.length > 0) {
    await supabase.from('schedules').upsert(draftSchedules, {
      onConflict: 'employee_id,schedule_date',
      ignoreDuplicates: true,
    })
  }

  return { inserted: draftSchedules.length, violations }
}

// ─── Publish validation ────────────────────────────────────────────────────────

export async function validatePublish(weekStartDate: string, companyId: string) {
  const supabase = createSupabaseServerClient()
  const weekEndDate = addDays(weekStartDate, 6)

  const [{ data: schedules }, { data: rules }] = await Promise.all([
    supabase.from('schedules')
      .select('*, shift_templates(*)')
      .eq('company_id', companyId)
      .gte('schedule_date', weekStartDate)
      .lte('schedule_date', weekEndDate)
      .eq('is_published', false),
    supabase.from('shift_rules')
      .select('*')
      .eq('company_id', companyId)
      .eq('is_active', true),
  ])

  const warnings: string[] = []

  // Check for understaffed shifts
  if (schedules && rules) {
    const weekDates = expandDateRange(weekStartDate, weekEndDate)
    for (const date of weekDates) {
      const dow = dateToDayOfWeek(date)
      const dayRules = rules.filter(r => r.applies_to_days.includes(dow))
      for (const rule of dayRules) {
        const filled = schedules.filter(s => s.shift_template_id === rule.shift_template_id && s.schedule_date === date).length
        if (filled < rule.min_staff_count) {
          warnings.push(`${date}: ${filled}/${rule.min_staff_count} staff for shift rule`)
        }
      }
    }
  }

  return { warnings, count: schedules?.length ?? 0 }
}

// ─── Swap validation ───────────────────────────────────────────────────────────

export async function validateSwap(
  requesterScheduleId: string,
  targetScheduleId: string,
  companyId: string
): Promise<{ valid: boolean; reason?: string }> {
  const supabase = createSupabaseServerClient()

  const [{ data: reqSched }, { data: tgtSched }] = await Promise.all([
    supabase.from('schedules').select('*, employees(*), shift_templates(*)').eq('id', requesterScheduleId).single(),
    supabase.from('schedules').select('*, employees(*), shift_templates(*)').eq('id', targetScheduleId).single(),
  ])

  if (!reqSched || !tgtSched) return { valid: false, reason: 'Schedule not found' }
  if (reqSched.company_id !== companyId || tgtSched.company_id !== companyId) {
    return { valid: false, reason: 'CROSS_COMPANY_SWAP' }
  }

  const reqEmp = (reqSched as { employees: Employee }).employees
  const tgtEmp = (tgtSched as { employees: Employee }).employees

  // Post-swap hours check: requester gains target hours, loses own hours
  const reqTempl = (reqSched as { shift_templates?: ShiftTemplate }).shift_templates ?? null
  const tgtTempl = (tgtSched as { shift_templates?: ShiftTemplate }).shift_templates ?? null

  if (reqTempl && tgtTempl) {
    const reqLoses = shiftDurationHours(reqTempl, reqSched.schedule_date)
    const reqGains = shiftDurationHours(tgtTempl, tgtSched.schedule_date)
    const tgtLoses = shiftDurationHours(tgtTempl, tgtSched.schedule_date)
    const tgtGains = shiftDurationHours(reqTempl, reqSched.schedule_date)

    // Fetch current weekly hours for both employees (simplified — fetch all schedules for their week)
    // For now, allow with a soft check
    if (reqGains - reqLoses > (reqEmp.max_hours_per_week - 48)) {
      return { valid: false, reason: 'HOURS_EXCEEDED_REQUESTER' }
    }
    if (tgtGains - tgtLoses > (tgtEmp.max_hours_per_week - 48)) {
      return { valid: false, reason: 'HOURS_EXCEEDED_TARGET' }
    }
  }

  return { valid: true }
}
