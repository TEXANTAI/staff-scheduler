export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { TimeOffCreateSchema, apiError } from '@/lib/validations'

export const GET = withAuth(async (_req, session) => {
  const supabase = createSupabaseServerClient()

  let query = supabase
    .from('time_off_requests')
    .select('*, employee:employees!employee_id(id, full_name, department)')
    .eq('company_id', session.company_id)
    .order('created_at', { ascending: false })

  if (session.role === 'employee') {
    query = query.eq('employee_id', session.employee_id)
  }

  const { data, error } = await query
  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data)
})

export const POST = withAuth(async (req, session) => {
  const body = await req.json()
  const parsed = TimeOffCreateSchema.safeParse({ ...body, company_id: session.company_id })
  if (!parsed.success) return apiError('Invalid input', 'VALIDATION_ERROR', parsed.error.flatten())

  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase
    .from('time_off_requests')
    .insert({ ...parsed.data, employee_id: session.employee_id })
    .select()
    .single()

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data, { status: 201 })
})

