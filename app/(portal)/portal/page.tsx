import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import PortalClient from '@/components/portal/PortalClient'
import type { ScheduleWithDetails, Employee } from '@/lib/types'

function getWeekStart() {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const mon = new Date(now)
  mon.setDate(now.getDate() + diff)
  return mon.toISOString().slice(0, 10)
}

export default async function PortalPage() {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: employee } = await supabase
    .from('employees')
    .select('*, companies(name)')
    .eq('auth_user_id', user.id)
    .single()

  if (!employee) redirect('/login')

  const weekStart = getWeekStart()
  const weekEnd = (() => { const d = new Date(weekStart); d.setDate(d.getDate() + 13); return d.toISOString().slice(0, 10) })()

  const [{ data: schedules }, { data: avail }, { data: mySwaps }, { data: myTimeOff }, { data: colleagues }] = await Promise.all([
    supabase.from('schedules')
      .select('*, employee:employees!employee_id(id,full_name,preferred_name,department,role), shift_template:shift_templates!shift_template_id(id,name,start_time,end_time,crosses_midnight,color,break_minutes)')
      .eq('employee_id', employee.id)
      .gte('schedule_date', weekStart)
      .lte('schedule_date', weekEnd)
      .eq('is_published', true)
      .order('schedule_date'),
    supabase.from('availability').select('*').eq('employee_id', employee.id).order('day_of_week'),
    supabase.from('swap_requests')
      .select('*, requester:employees!requester_id(full_name), target:employees!target_id(full_name)')
      .or(`requester_id.eq.${employee.id},target_id.eq.${employee.id}`)
      .order('created_at', { ascending: false }).limit(10),
    supabase.from('time_off_requests').select('*').eq('employee_id', employee.id).order('created_at', { ascending: false }).limit(10),
    supabase.from('employees').select('id, full_name, department').eq('company_id', employee.company_id).eq('is_active', true).neq('id', employee.id),
  ])

  const companyName = (employee as { companies?: { name?: string } }).companies?.name ?? 'My Restaurant'

  return (
    <PortalClient
      employee={employee as Employee}
      companyName={companyName}
      initialSchedules={(schedules ?? []) as ScheduleWithDetails[]}
      initialAvailability={avail ?? []}
      initialSwaps={mySwaps ?? []}
      initialTimeOff={myTimeOff ?? []}
      colleagues={(colleagues ?? []) as Pick<Employee, 'id' | 'full_name' | 'department'>[]}
    />
  )
}
