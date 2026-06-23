import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import DashboardShell from '@/components/layout/DashboardShell'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: employee } = await supabase
    .from('employees')
    .select('id, full_name, preferred_name, role, company_id, companies(name)')
    .eq('auth_user_id', user.id)
    .single()

  if (!employee || employee.role !== 'manager') redirect('/portal')

  const companyName = (employee as { companies?: { name?: string } }).companies?.name ?? 'My Restaurant'

  return (
    <DashboardShell employeeName={employee.preferred_name ?? employee.full_name} companyName={companyName}>
      {children}
    </DashboardShell>
  )
}
