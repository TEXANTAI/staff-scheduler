export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withManagerAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { ScheduleCreateSchema, WeekQuerySchema, apiError } from '@/lib/validations'

export const GET = withManagerAuth(async (req, session) => {
  const { searchParams } = new URL(req.url)
  const parsed = WeekQuerySchema.safeParse({
    week_start_date: searchParams.get('week_start_date'),
    company_id: searchParams.get('company_id') ?? session.company_id,
  })
  if (!parsed.success) return apiError('Invalid query', 'VALIDATION_ERROR', parsed.error.flatten())

  const { week_start_date, company_id } = parsed.data
  const weekEnd = new Date(week_start_date)
  weekEnd.setDate(weekEnd.getDate() + 6)
  const week_end_date = weekEnd.toISOString().slice(0, 10)

  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase
    .from('schedules')
    .select(`
      *,
      employee:employees!employee_id(id, full_name, preferred_name, department, role),
      shift_template:shift_templates!shift_template_id(id, name, start_time, end_time, crosses_midnight, color, break_minutes)
    `)
    .eq('company_id', company_id)
    .gte('schedule_date', week_start_date)
    .lte('schedule_date', week_end_date)
    .order('schedule_date')

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data)
})

export const POST = withManagerAuth(async (req, session) => {
  const body = await req.json()
  const parsed = ScheduleCreateSchema.safeParse({ ...body, company_id: body.company_id ?? session.company_id })
  if (!parsed.success) return apiError('Invalid input', 'VALIDATION_ERROR', parsed.error.flatten())

  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase
    .from('schedules')
    .upsert({ ...parsed.data, created_by: session.user_id }, { onConflict: 'employee_id,schedule_date' })
    .select()
    .single()

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data, { status: 201 })
})

