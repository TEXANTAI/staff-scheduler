'use client'

import { useState, useCallback } from 'react'
import { DragDropContext, DropResult } from '@hello-pangea/dnd'
import { format, addDays } from 'date-fns'
import { useDraftSchedule } from '@/hooks/useDraftSchedule'
import { useRealtime } from '@/hooks/useRealtime'
import RosterCell from '@/components/roster/RosterCell'
import ShiftPalette, { PALETTE_DROPPABLE_ID } from '@/components/dnd/ShiftPalette'
import WeekNavigator from '@/components/roster/WeekNavigator'
import type { Employee, ShiftTemplate, ScheduleWithDetails, PublicHoliday } from '@/lib/types'

interface Props {
  employees: Employee[]
  templates: ShiftTemplate[]
  initialSchedules: ScheduleWithDetails[]
  publicHolidays: PublicHoliday[]
  companyId: string
  weekStart: Date
  onWeekChange: (d: Date) => void
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function RosterGrid({
  employees, templates, initialSchedules, publicHolidays, companyId, weekStart, onWeekChange,
}: Props) {
  const { dispatch, getCell, getEmployeeWeeklyHours } = useDraftSchedule(initialSchedules)
  const [publishing, setPublishing] = useState(false)
  const [autoRunning, setAutoRunning] = useState(false)
  const [message, setMessage] = useState('')

  const weekDates = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i)
    return d.toISOString().slice(0, 10)
  })
  const phSet = new Set(publicHolidays.map(h => h.holiday_date))
  const templateMap = new Map(templates.map(t => [t.id, t]))

  // Group employees by department
  const deptMap = new Map<string, Employee[]>()
  for (const emp of employees) {
    const arr = deptMap.get(emp.department) ?? []
    arr.push(emp)
    deptMap.set(emp.department, arr)
  }

  // Realtime refresh
  const weekStartDate = weekDates[0]
  const refresh = useCallback(async () => {
    const res = await fetch(`/api/schedules?week_start_date=${weekStartDate}&company_id=${companyId}`)
    if (res.ok) {
      const data = await res.json()
      dispatch({ type: 'LOAD', schedules: data })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStartDate, companyId])

  useRealtime('schedules', { company_id: companyId }, refresh)

  function onDragEnd(result: DropResult) {
    const { source, destination, draggableId } = result
    if (!destination || destination.droppableId === PALETTE_DROPPABLE_ID) return
    if (destination.droppableId === source.droppableId) return

    const [destEmpId, destDate] = destination.droppableId.split('|')

    // Dragging from palette: draggableId = "template|<id>"
    if (draggableId.startsWith('template|')) {
      const templateId = draggableId.split('|')[1]
      const tmpl = templateMap.get(templateId) ?? null
      dispatch({
        type: 'ASSIGN',
        employeeId: destEmpId,
        date: destDate,
        templateId,
        templateMeta: tmpl ? {
          id: tmpl.id, name: tmpl.name, start_time: tmpl.start_time,
          end_time: tmpl.end_time, crosses_midnight: tmpl.crosses_midnight,
          color: tmpl.color, break_minutes: tmpl.break_minutes,
        } : null,
      })
      // Persist immediately
      fetch('/api/schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee_id: destEmpId, shift_template_id: templateId, schedule_date: destDate, company_id: companyId }),
      })
      return
    }

    // Dragging existing assignment: source is "empId|date"
    const [srcEmpId, srcDate] = source.droppableId.split('|')
    dispatch({ type: 'MOVE', fromEmployeeId: srcEmpId, fromDate: srcDate, toEmployeeId: destEmpId, toDate: destDate })
  }

  async function handlePublish() {
    setPublishing(true)
    const res = await fetch('/api/schedules/publish', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ week_start_date: weekDates[0], company_id: companyId }),
    })
    const data = await res.json()
    setMessage(res.ok ? `Published ${data.published} schedules` : data.error)
    setPublishing(false)
  }

  function handleAssign(employeeId: string, date: string, tmpl: ShiftTemplate) {
    dispatch({
      type: 'ASSIGN',
      employeeId,
      date,
      templateId: tmpl.id,
      templateMeta: {
        id: tmpl.id, name: tmpl.name, start_time: tmpl.start_time,
        end_time: tmpl.end_time, crosses_midnight: tmpl.crosses_midnight,
        color: tmpl.color, break_minutes: tmpl.break_minutes,
      },
    })
    fetch('/api/schedules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ employee_id: employeeId, shift_template_id: tmpl.id, schedule_date: date, company_id: companyId }),
    })
  }

  async function handleAutoSchedule() {
    setAutoRunning(true)
    const res = await fetch('/api/auto-schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ week_start_date: weekDates[0], company_id: companyId }),
    })
    const data = await res.json()
    if (res.ok) {
      await refresh()
      setMessage(`Auto-scheduled: ${data.inserted} shifts, ${data.violations?.length ?? 0} warnings`)
    } else {
      setMessage(data.error)
    }
    setAutoRunning(false)
  }

  return (
    <div className="flex gap-6 h-full">
      {/* Left: shift palette */}
      <DragDropContext onDragEnd={onDragEnd}>
        <ShiftPalette templates={templates} />

        {/* Right: roster grid */}
        <div className="flex-1 min-w-0 flex flex-col gap-4">
          {/* Toolbar */}
          <div className="flex items-center gap-4 flex-wrap">
            <WeekNavigator weekStart={weekStart} onWeekChange={onWeekChange} />
            <div className="ml-auto flex items-center gap-2">
              {message && <span className="text-xs text-slate-400">{message}</span>}
              <button
                onClick={handleAutoSchedule}
                disabled={autoRunning}
                className="px-3 py-1.5 text-xs font-medium bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white rounded-lg transition-colors"
              >
                {autoRunning ? 'Running…' : '✨ Auto-Schedule'}
              </button>
              <button
                onClick={handlePublish}
                disabled={publishing}
                className="px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg transition-colors"
              >
                {publishing ? 'Publishing…' : '🚀 Publish Week'}
              </button>
            </div>
          </div>

          {/* Grid */}
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-900">
                  <th className="sticky left-0 z-10 bg-slate-900 text-left px-4 py-3 text-slate-400 font-medium text-xs w-44 border-b border-slate-800">
                    Employee
                  </th>
                  {weekDates.map((date, i) => {
                    const isHoliday = phSet.has(date)
                    return (
                      <th key={date} className={`px-2 py-3 text-center text-xs font-medium border-b border-slate-800 min-w-[110px] ${
                        isHoliday ? 'text-orange-400' : 'text-slate-400'
                      }`}>
                        <div>{DAYS[i]}</div>
                        <div className="font-normal text-[10px] mt-0.5">
                          {format(new Date(date), 'MMM d')}
                          {isHoliday && <span className="ml-1">🎉</span>}
                        </div>
                      </th>
                    )
                  })}
                  <th className="px-3 py-3 text-center text-xs font-medium text-slate-400 border-b border-slate-800 w-16">
                    Hrs
                  </th>
                </tr>
              </thead>
              <tbody>
                {Array.from(deptMap.entries()).map(([dept, deptEmps]) => (
                  <>
                    {/* Department header row */}
                    <tr key={`dept-${dept}`} className="bg-slate-900/60">
                      <td
                        colSpan={9}
                        className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500 border-b border-slate-800/50"
                      >
                        {dept}
                      </td>
                    </tr>

                    {deptEmps.map(emp => {
                      const weekHrs = getEmployeeWeeklyHours(emp.id)
                      const isOT = weekHrs > 48
                      return (
                        <tr key={emp.id} className="border-b border-slate-800/40 hover:bg-slate-800/20">
                          <td className="sticky left-0 z-10 bg-slate-950 hover:bg-slate-900 px-4 py-2 border-b border-slate-800/40">
                            <div className="font-medium text-white text-xs truncate">
                              {emp.preferred_name ?? emp.full_name}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">{emp.role}</div>
                          </td>
                          {weekDates.map(date => (
                            <td key={date} className="px-1.5 py-1.5">
                              <RosterCell
                                droppableId={`${emp.id}|${date}`}
                                schedule={getCell(emp.id, date)}
                                isHoliday={phSet.has(date)}
                                templates={templates}
                                onAssign={handleAssign}
                                onRemove={(empId, d) => dispatch({ type: 'REMOVE', employeeId: empId, date: d })}
                              />
                            </td>
                          ))}
                          <td className={`px-3 py-2 text-center text-xs font-mono ${isOT ? 'text-orange-400 font-bold' : 'text-slate-400'}`}>
                            {weekHrs.toFixed(1)}
                            {isOT && <span className="block text-[9px]">OT</span>}
                          </td>
                        </tr>
                      )
                    })}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </DragDropContext>
    </div>
  )
}
