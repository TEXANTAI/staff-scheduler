import { createSupabaseServerClient } from '@/lib/supabase-server'
import RosterGridWrapper from '@/components/roster/RosterGridWrapper'
import SummaryCards from '@/components/dashboard/SummaryCards'
import CoverageHeatmap from '@/components/dashboard/CoverageHeatmap'
import LaborCostEstimator from '@/components/dashboard/LaborCostEstimator'
import type { Employee, ShiftTemplate, ScheduleWithDetails, PublicHoliday } from '@/lib/types'

function getWeekStart() {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? -6 : 1 - day // Monday
  const mon = new Date(now)
  mon.setDate(now.getDate() + diff)
  return mon.toISOString().slice(0, 10)
}

export default async function DashboardPage() {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: employee } = await supabase.from('employees').select('company_id').eq('auth_user_id', user!.id).single()
  const companyId = employee!.company_id
  const weekStart = getWeekStart()
  const weekEnd = (() => { const d = new Date(weekStart); d.setDate(d.getDate() + 6); return d.toISOString().slice(0, 10) })()

  const [
    { data: employees },
    { data: templates },
    { data: schedules },
    { data: holidays },
    { data: coverageRaw },
    { data: swapReqs },
  ] = await Promise.all([
    supabase.from('employees').select('*').eq('company_id', companyId).eq('is_active', true).order('department').order('full_name'),
    supabase.from('shift_templates').select('*').eq('company_id', companyId).eq('is_active', true),
    supabase.from('schedules').select('*, employee:employees!employee_id(id,full_name,preferred_name,department,role), shift_template:shift_templates!shift_template_id(id,name,start_time,end_time,crosses_midnight,color,break_minutes)')
      .eq('company_id', companyId).gte('schedule_date', weekStart).lte('schedule_date', weekEnd),
    supabase.from('public_holidays').select('*').eq('company_id', companyId).gte('holiday_date', weekStart).lte('holiday_date', weekEnd),
    supabase.from('schedules').select('schedule_date').eq('company_id', companyId).gte('schedule_date', weekStart).lte('schedule_date', weekEnd),
    supabase.from('swap_requests').select('status').eq('company_id', companyId),
  ])

  const scheduledThisWeek = new Set((coverageRaw ?? []).map((s: { schedule_date: string }) => s.schedule_date)).size
  const pendingRequests = (swapReqs ?? []).filter((s: { status: string }) => s.status === 'pending').length

  const initialStats = {
    totalEmployees: (employees ?? []).length,
    scheduledThisWeek,
    openShifts: 0, // computed client-side after coverage fetch
    pendingRequests,
  }

  return (
    <div className="flex flex-col gap-6 h-full">
      <SummaryCards initial={initialStats} companyId={companyId} weekStartDate={weekStart} />

      <div className="flex gap-6 flex-1 min-h-0">
        {/* Main roster area */}
        <div className="flex-1 min-w-0">
          <RosterGridWrapper
            employees={(employees ?? []) as Employee[]}
            templates={(templates ?? []) as ShiftTemplate[]}
            initialSchedules={(schedules ?? []) as ScheduleWithDetails[]}
            publicHolidays={(holidays ?? []) as PublicHoliday[]}
            companyId={companyId}
            weekStartStr={weekStart}
          />
        </div>

        {/* Right panel */}
        <div className="w-56 flex-shrink-0 flex flex-col gap-6 hidden xl:flex">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <CoverageHeatmap cells={[]} />
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <LaborCostEstimator weekStartDate={weekStart} companyId={companyId} />
          </div>
        </div>
      </div>
    </div>
  )
}
