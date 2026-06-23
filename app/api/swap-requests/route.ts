export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { SwapRequestCreateSchema, apiError } from '@/lib/validations'
import { validateSwap } from '@/lib/schedule-utils'

export const GET = withAuth(async (_req, session) => {
  const supabase = createSupabaseServerClient()

  let query = supabase
    .from('swap_requests')
    .select(`
      *,
      requester:employees!requester_id(id, full_name),
      target:employees!target_id(id, full_name),
      requester_schedule:schedules!requester_schedule_id(*),
      target_schedule:schedules!target_schedule_id(*)
    `)
    .eq('company_id', session.company_id)
    .order('created_at', { ascending: false })

  if (session.role === 'employee') {
    query = query.or(`requester_id.eq.${session.employee_id},target_id.eq.${session.employee_id}`)
  }

  const { data, error } = await query
  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data)
})

export const POST = withAuth(async (req, session) => {
  const body = await req.json()
  const parsed = SwapRequestCreateSchema.safeParse({ ...body, company_id: session.company_id })
  if (!parsed.success) return apiError('Invalid input', 'VALIDATION_ERROR', parsed.error.flatten())

  // Validate swap
  if (parsed.data.target_schedule_id) {
    const validation = await validateSwap(
      parsed.data.requester_schedule_id,
      parsed.data.target_schedule_id,
      session.company_id
    )
    if (!validation.valid) {
      return apiError('Swap not valid', validation.reason ?? 'INVALID_SWAP', undefined, 422)
    }
  }

  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase
    .from('swap_requests')
    .insert({ ...parsed.data, requester_id: session.employee_id })
    .select()
    .single()

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data, { status: 201 })
})

