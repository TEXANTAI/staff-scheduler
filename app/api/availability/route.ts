export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { AvailabilityUpsertSchema, apiError } from '@/lib/validations'

export const GET = withAuth(async (_req, session) => {
  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase
    .from('availability')
    .select('*')
    .eq('employee_id', session.employee_id)
    .order('day_of_week')

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data)
})

export const POST = withAuth(async (req, session) => {
  const body = await req.json()
  const parsed = AvailabilityUpsertSchema.safeParse(body)
  if (!parsed.success) return apiError('Invalid input', 'VALIDATION_ERROR', parsed.error.flatten())

  const rows = parsed.data.map(row => ({ ...row, employee_id: session.employee_id }))

  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase
    .from('availability')
    .upsert(rows, { onConflict: 'employee_id,day_of_week' })
    .select()

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data)
})

