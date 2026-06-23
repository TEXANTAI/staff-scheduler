export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withManagerAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { PublishScheduleSchema, apiError } from '@/lib/validations'
import { validatePublish } from '@/lib/schedule-utils'

export const PATCH = withManagerAuth(async (req, session) => {
  const body = await req.json()
  const parsed = PublishScheduleSchema.safeParse({ ...body, company_id: body.company_id ?? session.company_id })
  if (!parsed.success) return apiError('Invalid input', 'VALIDATION_ERROR', parsed.error.flatten())

  const { week_start_date, company_id } = parsed.data
  const weekEnd = new Date(week_start_date)
  weekEnd.setDate(weekEnd.getDate() + 6)
  const week_end_date = weekEnd.toISOString().slice(0, 10)

  // Pre-publish validation
  const { warnings, count } = await validatePublish(week_start_date, company_id)

  if (count === 0) return apiError('No draft schedules found for this week', 'NO_DRAFTS', undefined, 422)

  const supabase = createSupabaseServerClient()
  const { error } = await supabase
    .from('schedules')
    .update({
      is_published: true,
      published_by: session.user_id,
      published_at: new Date().toISOString(),
    })
    .eq('company_id', company_id)
    .gte('schedule_date', week_start_date)
    .lte('schedule_date', week_end_date)
    .eq('is_published', false)

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json({ published: count, warnings })
})

