export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withManagerAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { TimeOffUpdateSchema, apiError } from '@/lib/validations'

export const PATCH = withManagerAuth(async (req, session) => {
  const id = req.nextUrl.pathname.split('/').pop()!
  const body = await req.json()
  const parsed = TimeOffUpdateSchema.safeParse(body)
  if (!parsed.success) return apiError('Invalid input', 'VALIDATION_ERROR', parsed.error.flatten())

  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase
    .from('time_off_requests')
    .update({ ...parsed.data, reviewed_by: session.user_id })
    .eq('id', id)
    .eq('company_id', session.company_id)
    .select()
    .single()

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data)
})
