export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withManagerAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { WeekQuerySchema, apiError } from '@/lib/validations'
import type { CoverageCell } from '@/lib/types'

export const GET = withManagerAuth(async (req, session) => {
  const { searchParams } = new URL(req.url)
  const parsed = WeekQuerySchema.safeParse({
    week_start_date: searchParams.get('week_start_date'),
    company_id: session.company_id,
  })
  if (!parsed.success) return apiError('Invalid query', 'VALIDATION_ERROR', parsed.error.flatten())

  const { week_start_date, company_id } = parsed.data
  const weekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(week_start_date)
    d.setDate(d.getDate() + i)
    return d.toISOString().slice(0, 10)
  })
  const week_end_date = weekDates[6]

  const supabase = createSupabaseServerClient()
  const [{ data: schedules }, { data: rules }] = await Promise.all([
    supabase.from('schedules').select('schedule_date, shift_template_id')
      .eq('company_id', company_id).gte('schedule_date', week_start_date).lte('schedule_date', week_end_date),
    supabase.from('shift_rules').select('*').eq('company_id', company_id).eq('is_active', true),
  ])

  // Count scheduled slots per date
  const scheduledByDate = new Map<string, number>()
  for (const s of schedules ?? []) {
    scheduledByDate.set(s.schedule_date, (scheduledByDate.get(s.schedule_date) ?? 0) + 1)
  }

  // Count required slots per date (from rules)
  const requiredByDate = new Map<string, number>()
  for (const date of weekDates) {
    const jsDay = new Date(date).getDay()
    const dow = jsDay === 0 ? 6 : jsDay - 1 // 0=Monâ€¦6=Sun
    const dayRules = (rules ?? []).filter(r => r.applies_to_days.includes(dow))
    const required = dayRules.reduce((sum, r) => sum + r.min_staff_count, 0)
    requiredByDate.set(date, required)
  }

  const cells: CoverageCell[] = weekDates.map((date, i) => {
    const scheduled = scheduledByDate.get(date) ?? 0
    const required = requiredByDate.get(date) ?? 0
    return {
      date,
      day_of_week: i, // 0=Mon
      scheduled,
      required,
      ratio: required === 0 ? 1 : scheduled / required,
    }
  })

  return NextResponse.json(cells)
})

