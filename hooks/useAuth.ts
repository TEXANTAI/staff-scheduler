'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { EmployeeRole } from '@/lib/types'

interface AuthState {
  userId: string | null
  role: EmployeeRole | null
  isLoading: boolean
}

export function useAuth(): AuthState & { signOut: () => Promise<void> } {
  const [state, setState] = useState<AuthState>({ userId: null, role: null, isLoading: true })

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        setState({ userId: null, role: null, isLoading: false })
        return
      }
      const { data: emp } = await supabase.from('employees').select('role').eq('auth_user_id', user.id).single()
      setState({ userId: user.id, role: (emp?.role as EmployeeRole) ?? null, isLoading: false })
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!session?.user) {
        setState({ userId: null, role: null, isLoading: false })
        return
      }
      const { data: emp } = await supabase.from('employees').select('role').eq('auth_user_id', session.user.id).single()
      setState({ userId: session.user.id, role: (emp?.role as EmployeeRole) ?? null, isLoading: false })
    })

    return () => subscription.unsubscribe()
  }, [])

  return {
    ...state,
    signOut: async () => { await supabase.auth.signOut() },
  }
}
