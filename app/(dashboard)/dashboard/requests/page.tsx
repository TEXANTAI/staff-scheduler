import { createSupabaseServerClient } from '@/lib/supabase-server'
import RequestsClient from '@/components/requests/RequestsClient'

export default async function RequestsPage() {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: me } = await supabase.from('employees').select('company_id').eq('auth_user_id', user!.id).single()
  const companyId = me!.company_id

  const [{ data: swaps }, { data: timeOff }] = await Promise.all([
    supabase.from('swap_requests')
      .select('*, requester:employees!requester_id(id,full_name), target:employees!target_id(id,full_name)')
      .eq('company_id', companyId).order('created_at', { ascending: false }),
    supabase.from('time_off_requests')
      .select('*, employee:employees!employee_id(id,full_name,department)')
      .eq('company_id', companyId).order('created_at', { ascending: false }),
  ])

  return (
    <div>
      <h1 className="text-xl font-semibold text-white mb-6">Requests</h1>
      <RequestsClient initialSwaps={swaps ?? []} initialTimeOff={timeOff ?? []} companyId={companyId} />
    </div>
  )
}
