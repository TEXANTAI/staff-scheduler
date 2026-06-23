export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withManagerAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { SwapRequestUpdateSchema, apiError } from '@/lib/validations'

export const PATCH = withManagerAuth(async (req, session) => {
  const id = req.nextUrl.pathname.split('/').pop()!
  const body = await req.json()
  const parsed = SwapRequestUpdateSchema.safeParse(body)
  if (!parsed.success) return apiError('Invalid input', 'VALIDATION_ERROR', parsed.error.flatten())

  const supabase = createSupabaseServerClient()

  // Fetch the swap request first
  const { data: swapReq, error: fetchError } = await supabase
    .from('swap_requests')
    .select('*, requester_schedule:schedules!requester_schedule_id(*), target_schedule:schedules!target_schedule_id(*)')
    .eq('id', id)
    .eq('company_id', session.company_id)
    .single()

  if (fetchError || !swapReq) return apiError('Swap request not found', 'NOT_FOUND', undefined, 404)
  if (swapReq.status !== 'pending' && swapReq.status !== 'accepted') {
    return apiError('Cannot update a finalized swap request', 'INVALID_STATE', undefined, 422)
  }

  // Update swap request status
  const { error: updateError } = await supabase
    .from('swap_requests')
    .update({
      status: parsed.data.status,
      manager_notes: parsed.data.manager_notes,
      reviewed_by: session.user_id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (updateError) return apiError(updateError.message, 'DB_ERROR', undefined, 500)

  // If approved: atomically swap the shift_template_ids on both schedule records
  if (parsed.data.status === 'manager_approved' && swapReq.requester_schedule && swapReq.target_schedule) {
    const reqSched = swapReq.requester_schedule as { id: string; shift_template_id: string }
    const tgtSched = swapReq.target_schedule as { id: string; shift_template_id: string }

    const [r1, r2] = await Promise.all([
      supabase.from('schedules').update({ shift_template_id: tgtSched.shift_template_id, status: 'swapped' }).eq('id', reqSched.id),
      supabase.from('schedules').update({ shift_template_id: reqSched.shift_template_id, status: 'swapped' }).eq('id', tgtSched.id),
    ])

    if (r1.error || r2.error) {
      return apiError('Failed to swap schedules', 'DB_ERROR', undefined, 500)
    }
  }

  return NextResponse.json({ success: true, status: parsed.data.status })
})
