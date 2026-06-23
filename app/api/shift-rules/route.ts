export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withManagerAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { ShiftRuleCreateSchema, apiError } from '@/lib/validations'

export const GET = withManagerAuth(async (_req, session) => {
  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase
    .from('shift_rules')
    .select('*, shift_templates(name, color)')
    .eq('company_id', session.company_id)
    .eq('is_active', true)

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data)
})

export const POST = withManagerAuth(async (req, session) => {
  const body = await req.json()
  const parsed = ShiftRuleCreateSchema.safeParse({ ...body, company_id: session.company_id })
  if (!parsed.success) return apiError('Invalid input', 'VALIDATION_ERROR', parsed.error.flatten())

  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase
    .from('shift_rules')
    .insert(parsed.data)
    .select()
    .single()

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data, { status: 201 })
})

