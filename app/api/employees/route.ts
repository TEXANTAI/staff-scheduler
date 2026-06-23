export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { withManagerAuth } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { EmployeeCreateSchema, apiError } from '@/lib/validations'

export const GET = withManagerAuth(async (_req, session) => {
  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase
    .from('employees')
    .select('*')
    .eq('company_id', session.company_id)
    .eq('is_active', true)
    .order('department')
    .order('full_name')

  if (error) return apiError(error.message, 'DB_ERROR', undefined, 500)
  return NextResponse.json(data)
})

export const POST = withManagerAuth(async (req, session) => {
  const body = await req.json()
  const parsed = EmployeeCreateSchema.safeParse({ ...body, company_id: session.company_id })
  if (!parsed.success) return apiError('Invalid input', 'VALIDATION_ERROR', parsed.error.flatten())

  // Insert employee record first
  const supabase = createSupabaseServerClient()
  const { data: employee, error: empError } = await supabase
    .from('employees')
    .insert({ ...parsed.data })
    .select()
    .single()

  if (empError) return apiError(empError.message, 'DB_ERROR', undefined, 500)

  // Send magic link invite
  const { error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(parsed.data.email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'}/auth/callback`,
    data: { employee_id: employee.id },
  })

  if (inviteError) {
    // Non-fatal: employee record exists, they can be invited again later
    console.warn('[invite error]', inviteError.message)
  }

  return NextResponse.json(employee, { status: 201 })
})

