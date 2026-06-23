import { createSupabaseServerClient } from '@/lib/supabase-server'
import SettingsClient from '@/components/settings/SettingsClient'
import type { ShiftTemplate } from '@/lib/types'

export default async function SettingsPage() {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: me } = await supabase.from('employees').select('company_id').eq('auth_user_id', user!.id).single()
  const companyId = me!.company_id

  const [{ data: templates }, , { data: holidays }] = await Promise.all([
    supabase.from('shift_templates').select('*').eq('company_id', companyId).order('name'),
    supabase.from('shift_rules').select('*').eq('company_id', companyId),
    supabase.from('public_holidays').select('*').eq('company_id', companyId).order('holiday_date'),
  ])

  return (
    <div>
      <h1 className="text-xl font-semibold text-white mb-6">Settings</h1>
      <SettingsClient
        initialTemplates={(templates ?? []) as ShiftTemplate[]}
        companyId={companyId}
        holidays={holidays ?? []}
      />
    </div>
  )
}
