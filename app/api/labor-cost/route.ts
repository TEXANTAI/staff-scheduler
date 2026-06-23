export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withManagerAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { WeekQuerySchema, apiError } from '@/lib/validations'
import { calcCompanyWeeklyCost } from '@/lib/labor-cost'
import type { Employee, ScheduleWithDetails, PublicHoliday } from '@/lib/types'

export const GET = withManagerAuth(async (req, session) => {
  const { searchParams } = new URL(req.url)
  const parsed = WeekQuerySchema.safeParse({
    week_start_date: searchParams.get('week_start_date'),
    company_id: session.company_id,
  })
  if (!parsed.success) return apiError('Invalid query', 'VALIDATION_ERROR', parsed.error.flatten())

  const { week_start_date, company_id } = parsed.data
  const weekEnd = new Date(week_start_date)
  weekEnd.setDate(weekEnd.getDate() + 6)
  const week_end_date = weekEnd.toISOString().slice(0, 10)

  const supabase = createSupabaseServerClient()
  const [{ data: employees }, { data: schedules }, { data: holidays }] = await Promise.all([
    supabase.from('employees').select('*').eq('company_id', company_id).eq('is_active', true),
    supabase
      .from('schedules')
      .select('*, employee:employees!employee_id(*), shift_template:shift_templates!shift_template_id(*)')
      .eq('company_id', company_id)
      .gte('schedule_date', week_start_date)
      .lte('schedule_date', week_end_date)
      .eq('is_published', true),
    supabase.from('public_holidays').select('*').eq('company_id', company_id)
      .gte('holiday_date', week_start_date).lte('holiday_date', week_end_date),
  ])

  const schedulesByEmployee = new Map<string, ScheduleWithDetails[]>()
  for (const s of (schedules ?? []) as ScheduleWithDetails[]) {
    const arr = schedulesByEmployee.get(s.employee_id) ?? []
    arr.push(s)
    schedulesByEmployee.set(s.employee_id, arr)
  }

  const result = calcCompanyWeeklyCost(
    (employees ?? []) as Employee[],
    schedulesByEmployee,
    (holidays ?? []) as PublicHoliday[],
    week_start_date
  )

  return NextResponse.json(result)
})

