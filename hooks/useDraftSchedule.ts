'use client'

import { useReducer } from 'react'
import type { ScheduleWithDetails } from '@/lib/types'

type Action =
  | { type: 'LOAD'; schedules: ScheduleWithDetails[] }
  | { type: 'ASSIGN'; employeeId: string; date: string; templateId: string; templateMeta: ScheduleWithDetails['shift_template'] }
  | { type: 'REMOVE'; employeeId: string; date: string }
  | { type: 'MOVE'; fromEmployeeId: string; fromDate: string; toEmployeeId: string; toDate: string }
  | { type: 'RESET' }

interface State {
  schedules: ScheduleWithDetails[]
  isDirty: boolean
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'LOAD':
      return { schedules: action.schedules, isDirty: false }

    case 'ASSIGN': {
      const filtered = state.schedules.filter(
        s => !(s.employee_id === action.employeeId && s.schedule_date === action.date)
      )
      const newEntry: ScheduleWithDetails = {
        id: `draft-${action.employeeId}-${action.date}`,
        company_id: '',
        employee_id: action.employeeId,
        shift_template_id: action.templateId,
        schedule_date: action.date,
        status: 'scheduled',
        is_published: false,
        published_by: null,
        published_at: null,
        notes: null,
        created_by: null,
        created_at: new Date().toISOString(),
        employee: { id: action.employeeId, full_name: '', preferred_name: null, department: '', role: 'employee' },
        shift_template: action.templateMeta,
      }
      return { schedules: [...filtered, newEntry], isDirty: true }
    }

    case 'REMOVE':
      return {
        schedules: state.schedules.filter(
          s => !(s.employee_id === action.employeeId && s.schedule_date === action.date)
        ),
        isDirty: true,
      }

    case 'MOVE': {
      const target = state.schedules.find(
        s => s.employee_id === action.fromEmployeeId && s.schedule_date === action.fromDate
      )
      if (!target) return state
      const filtered = state.schedules.filter(
        s => !(s.employee_id === action.fromEmployeeId && s.schedule_date === action.fromDate)
          && !(s.employee_id === action.toEmployeeId && s.schedule_date === action.toDate)
      )
      return {
        schedules: [...filtered, { ...target, employee_id: action.toEmployeeId, schedule_date: action.toDate }],
        isDirty: true,
      }
    }

    case 'RESET':
      return { schedules: [], isDirty: false }

    default:
      return state
  }
}

export function useDraftSchedule(initialSchedules: ScheduleWithDetails[] = []) {
  const [state, dispatch] = useReducer(reducer, {
    schedules: initialSchedules,
    isDirty: false,
  })

  function getCell(employeeId: string, date: string) {
    return state.schedules.find(s => s.employee_id === employeeId && s.schedule_date === date) ?? null
  }

  function getEmployeeWeeklyHours(employeeId: string): number {
    return state.schedules
      .filter(s => s.employee_id === employeeId && s.shift_template)
      .reduce((sum, s) => {
        const tmpl = s.shift_template!
        const st = tmpl.start_time.split(':').map(Number)
        const et = tmpl.end_time.split(':').map(Number)
        let hours = (et[0] * 60 + et[1] - st[0] * 60 - st[1]) / 60
        if (tmpl.crosses_midnight) hours += 24
        return sum + Math.max(0, hours - tmpl.break_minutes / 60)
      }, 0)
  }

  return { schedules: state.schedules, isDirty: state.isDirty, dispatch, getCell, getEmployeeWeeklyHours }
}
