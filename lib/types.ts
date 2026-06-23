// ─── Union types ─────────────────────────────────────────────────────────────

export type EmploymentType = 'full_time' | 'part_time' | 'contract'
export type EmployeeRole = 'manager' | 'employee'
export type ScheduleStatus = 'scheduled' | 'confirmed' | 'cancelled' | 'swapped'
export type SwapStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'manager_approved'
export type TimeOffStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'
export type TimeOffType = 'annual' | 'sick' | 'unpaid' | 'emergency' | 'other'

// ─── DB row types ─────────────────────────────────────────────────────────────

export interface Company {
  id: string
  name: string
  timezone: string
  created_at: string
}

export interface Employee {
  id: string
  company_id: string
  auth_user_id: string | null
  full_name: string
  preferred_name: string | null
  email: string
  phone: string | null
  department: string
  role: EmployeeRole
  employment_type: EmploymentType
  hourly_rate: number | null
  max_hours_per_week: number
  min_rest_hours_between_shifts: number
  is_active: boolean
  created_at: string
}

export interface ShiftTemplate {
  id: string
  company_id: string
  name: string
  start_time: string        // HH:MM
  end_time: string          // HH:MM
  crosses_midnight: boolean
  color: string             // hex
  break_minutes: number
  is_active: boolean
  created_at: string
}

export interface ShiftRule {
  id: string
  company_id: string
  shift_template_id: string
  department: string | null
  required_role: string | null
  min_staff_count: number
  applies_to_days: number[] // 0=Mon … 6=Sun
  is_active: boolean
  created_at: string
}

export interface Schedule {
  id: string
  company_id: string
  employee_id: string
  shift_template_id: string | null
  schedule_date: string     // YYYY-MM-DD
  status: ScheduleStatus
  is_published: boolean
  published_by: string | null
  published_at: string | null
  notes: string | null
  created_by: string | null
  created_at: string
}

export interface Availability {
  id: string
  employee_id: string
  day_of_week: number       // 0=Mon … 6=Sun
  is_available: boolean
  preferred_shift_id: string | null
  notes: string | null
}

export interface SwapRequest {
  id: string
  company_id: string
  requester_id: string
  target_id: string | null
  requester_schedule_id: string
  target_schedule_id: string | null
  reason: string | null
  status: SwapStatus
  manager_notes: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
}

export interface TimeOffRequest {
  id: string
  company_id: string
  employee_id: string
  start_date: string        // YYYY-MM-DD
  end_date: string
  type: TimeOffType
  reason: string | null
  status: TimeOffStatus
  reviewed_by: string | null
  created_at: string
}

export interface PublicHoliday {
  id: string
  company_id: string
  holiday_date: string      // YYYY-MM-DD
  name_en: string
  name_zh: string | null
  is_paid: boolean
}

// ─── Joined / UI types ────────────────────────────────────────────────────────

export interface ScheduleWithDetails extends Schedule {
  employee: Pick<Employee, 'id' | 'full_name' | 'preferred_name' | 'department' | 'role'>
  shift_template: Pick<ShiftTemplate, 'id' | 'name' | 'start_time' | 'end_time' | 'crosses_midnight' | 'color' | 'break_minutes'> | null
}

export interface SwapRequestWithDetails extends SwapRequest {
  requester: Pick<Employee, 'id' | 'full_name'>
  target: Pick<Employee, 'id' | 'full_name'> | null
  requester_schedule: Schedule
  target_schedule: Schedule | null
}

// ─── Business logic types ─────────────────────────────────────────────────────

export type ViolationType =
  | 'daily_ot'
  | 'weekly_ot'
  | 'rest_violation'
  | 'no_rest_day'
  | 'consecutive_days_warning'
  | 'understaffed'

export interface Violation {
  type: ViolationType
  employee_id?: string
  date?: string
  shift_template_id?: string
  detail?: string
}

export interface OvertimeResult {
  employee_id: string
  regular_hours: number
  overtime_hours: number
  rest_day_hours: number
  public_holiday_hours: number
  violations: Violation[]
}

export interface LaborCostBreakdown {
  employee_id: string
  employee_name: string
  regular: number
  overtime: number
  rest_day: number
  public_holiday: number
  total: number
}

export interface WeeklyLaborCost {
  total: number
  currency: 'MYR'
  per_employee: LaborCostBreakdown[]
  week_start_date: string
}

export interface CoverageCell {
  date: string
  day_of_week: number
  scheduled: number
  required: number
  ratio: number             // scheduled / required; 0 if required=0 and scheduled=0
}

export interface AuthSession {
  user_id: string
  employee_id: string
  company_id: string
  role: EmployeeRole
}
