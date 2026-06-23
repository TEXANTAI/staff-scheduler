export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withManagerAuth } from '@/lib/auth'
import { AutoScheduleSchema, apiError } from '@/lib/validations'
import { autoScheduleWeek } from '@/lib/schedule-utils'

export const POST = withManagerAuth(async (req, session) => {
  const body = await req.json()
  const parsed = AutoScheduleSchema.safeParse({ ...body, company_id: body.company_id ?? session.company_id })
  if (!parsed.success) return apiError('Invalid input', 'VALIDATION_ERROR', parsed.error.flatten())

  const { week_start_date, company_id } = parsed.data
  const result = await autoScheduleWeek(week_start_date, company_id)
  return NextResponse.json(result, { status: 201 })
})

