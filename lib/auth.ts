import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'
import type { AuthSession } from '@/lib/types'
import { apiError } from '@/lib/validations'

function makeClient(request: NextRequest) {
  const response = NextResponse.next()
  return {
    supabase: createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return request.cookies.getAll() },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            )
          },
        },
      }
    ),
    response,
  }
}

export async function requireAuth(request: NextRequest): Promise<AuthSession> {
  const { supabase } = makeClient(request)

  const { data: { user }, error } = await supabase.auth.getUser()

  if (error || !user) {
    throw apiError('Unauthorized', 'UNAUTHENTICATED', undefined, 401)
  }

  const { data: employee } = await supabase
    .from('employees')
    .select('id, company_id, role')
    .eq('auth_user_id', user.id)
    .single()

  if (!employee) {
    throw apiError('Employee record not found', 'NO_EMPLOYEE_RECORD', undefined, 403)
  }

  return {
    user_id: user.id,
    employee_id: employee.id,
    company_id: employee.company_id,
    role: employee.role as AuthSession['role'],
  }
}

export function requireManager(session: AuthSession): void {
  if (session.role !== 'manager') {
    throw apiError('Insufficient permissions', 'FORBIDDEN', undefined, 403)
  }
}

// Wrap an API route handler to catch thrown NextResponse errors
export function withAuth(
  handler: (req: NextRequest, session: AuthSession) => Promise<NextResponse>
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    try {
      const session = await requireAuth(req)
      return await handler(req, session)
    } catch (err) {
      if (err instanceof NextResponse) return err
      console.error('[API error]', err)
      return apiError('Internal server error', 'INTERNAL_ERROR', undefined, 500)
    }
  }
}

export function withManagerAuth(
  handler: (req: NextRequest, session: AuthSession) => Promise<NextResponse>
) {
  return withAuth(async (req, session) => {
    requireManager(session)
    return handler(req, session)
  })
}
