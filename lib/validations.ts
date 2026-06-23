import { z } from 'zod'
import { NextResponse } from 'next/server'

// ─── Shared field schemas ─────────────────────────────────────────────────────

const uuid = z.string().uuid()
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD')
const timeStr = z.string().regex(/^\d{2}:\d{2}$/, 'Must be HH:MM')

// ─── API input schemas ────────────────────────────────────────────────────────

export const AutoScheduleSchema = z.object({
  week_start_date: dateStr,
  company_id: uuid,
})

export const ScheduleCreateSchema = z.object({
  employee_id: uuid,
  shift_template_id: uuid,
  schedule_date: dateStr,
  company_id: uuid,
  notes: z.string().optional(),
})

export const PublishScheduleSchema = z.object({
  week_start_date: dateStr,
  company_id: uuid,
})

export const EmployeeCreateSchema = z.object({
  full_name: z.string().min(1),
  preferred_name: z.string().optional(),
  email: z.string().email(),
  phone: z.string().optional(),
  department: z.string().min(1),
  company_id: uuid,
  employment_type: z.enum(['full_time', 'part_time', 'contract']),
  hourly_rate: z.number().positive().optional(),
  max_hours_per_week: z.number().int().min(1).max(48).default(48),
  min_rest_hours_between_shifts: z.number().int().min(6).max(24).default(8),
  role: z.enum(['manager', 'employee']).default('employee'),
})

export const EmployeeUpdateSchema = EmployeeCreateSchema.partial().omit({ company_id: true })

export const ShiftTemplateCreateSchema = z.object({
  company_id: uuid,
  name: z.string().min(1),
  start_time: timeStr,
  end_time: timeStr,
  crosses_midnight: z.boolean().default(false),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#3B82F6'),
  break_minutes: z.number().int().min(0).default(30),
})

export const ShiftRuleCreateSchema = z.object({
  company_id: uuid,
  shift_template_id: uuid,
  department: z.string().optional(),
  required_role: z.string().optional(),
  min_staff_count: z.number().int().min(1),
  applies_to_days: z.array(z.number().int().min(0).max(6)),
})

export const SwapRequestCreateSchema = z.object({
  requester_schedule_id: uuid,
  target_schedule_id: uuid.optional(),
  target_id: uuid.optional(),
  reason: z.string().optional(),
  company_id: uuid,
})

export const SwapRequestUpdateSchema = z.object({
  status: z.enum(['manager_approved', 'rejected']),
  manager_notes: z.string().optional(),
})

export const TimeOffCreateSchema = z.object({
  start_date: dateStr,
  end_date: dateStr,
  type: z.enum(['annual', 'sick', 'unpaid', 'emergency', 'other']).default('annual'),
  reason: z.string().optional(),
  company_id: uuid,
}).refine(d => d.end_date >= d.start_date, { message: 'end_date must be ≥ start_date' })

export const TimeOffUpdateSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  manager_notes: z.string().optional(),
})

export const AvailabilityUpsertSchema = z.array(
  z.object({
    day_of_week: z.number().int().min(0).max(6),
    is_available: z.boolean(),
    preferred_shift_id: uuid.optional().nullable(),
    notes: z.string().optional(),
  })
)

export const WeekQuerySchema = z.object({
  week_start_date: dateStr,
  company_id: uuid,
})

// ─── Error response helper ────────────────────────────────────────────────────

export function apiError(
  error: string,
  code: string,
  details?: unknown,
  status = 400
): NextResponse {
  return NextResponse.json({ error, code, details }, { status })
}
