import { createSupabaseServerClient } from '@/lib/supabase-server'
import EmployeesClient from '@/components/employees/EmployeesClient'
import type { Employee } from '@/lib/types'

export default async function EmployeesPage() {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: me } = await supabase.from('employees').select('company_id').eq('auth_user_id', user!.id).single()
  const companyId = me!.company_id

  const { data: employees } = await supabase
    .from('employees')
    .select('*')
    .eq('company_id', companyId)
    .order('department')
    .order('full_name')

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-white">Employees</h1>
      </div>
      <EmployeesClient initial={(employees ?? []) as Employee[]} companyId={companyId} />
    </div>
  )
}
