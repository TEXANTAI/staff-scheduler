'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Droppable, Draggable } from '@hello-pangea/dnd'
import ShiftCard from '@/components/roster/ShiftCard'
import type { ScheduleWithDetails, ShiftTemplate } from '@/lib/types'

interface Props {
  droppableId: string  // format: "employeeId|date"
  schedule: ScheduleWithDetails | null
  isHoliday?: boolean
  templates?: ShiftTemplate[]
  onAssign?: (employeeId: string, date: string, template: ShiftTemplate) => void
  onRemove?: (employeeId: string, date: string) => void
}

interface DropPos { top: number; left: number; openUp: boolean }

export default function RosterCell({ droppableId, schedule, isHoliday, templates, onAssign, onRemove }: Props) {
  const [pos, setPos] = useState<DropPos | null>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const dropRef = useRef<HTMLDivElement>(null)
  const [empId, date] = droppableId.split('|')

  const close = useCallback(() => setPos(null), [])

  // Close on outside click or Escape
  useEffect(() => {
    if (!pos) return
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') close() }
    function onDown(e: MouseEvent) {
      if (dropRef.current && !dropRef.current.contains(e.target as Node) &&
          btnRef.current && !btnRef.current.contains(e.target as Node)) {
        close()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [pos, close])

  function handleOpen() {
    if (!templates?.length) return
    if (pos) { close(); return }
    const rect = btnRef.current!.getBoundingClientRect()
    const dropH = templates.length * 38 + 36   // estimated height
    const spaceBelow = window.innerHeight - rect.bottom - 8
    const openUp = spaceBelow < dropH && rect.top > dropH
    setPos({
      top: openUp ? rect.top - dropH - 4 : rect.bottom + 4,
      left: Math.min(rect.left, window.innerWidth - 164),
      openUp,
    })
  }

  const dropdown = pos && templates?.length ? createPortal(
    <div
      ref={dropRef}
      style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 9999, minWidth: 160 }}
      className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl overflow-hidden"
    >
      <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-700">
        Assign shift
      </div>
      {templates.map(t => (
        <button
          key={t.id}
          onMouseDown={e => {
            e.stopPropagation()   // prevent outside-click handler from firing first
            onAssign?.(empId, date, t)
            close()
          }}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-slate-700 transition-colors text-left"
        >
          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: t.color }} />
          <span className="font-medium truncate" style={{ color: t.color }}>{t.name}</span>
          <span className="ml-auto text-slate-500 flex-shrink-0 pl-2">
            {t.start_time.slice(0, 5)}–{t.end_time.slice(0, 5)}{t.crosses_midnight ? '+' : ''}
          </span>
        </button>
      ))}
    </div>,
    document.body
  ) : null

  return (
    <Droppable droppableId={droppableId} isDropDisabled={false}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.droppableProps}
          className={`min-h-[56px] p-1 rounded-lg border transition-colors ${
            snapshot.isDraggingOver
              ? 'border-blue-500/60 bg-blue-500/10'
              : isHoliday
              ? 'border-orange-500/20 bg-orange-500/5'
              : schedule
              ? 'border-slate-700/50 bg-slate-800/30'
              : 'border-dashed border-slate-700/40 bg-transparent hover:border-slate-600 hover:bg-slate-800/20'
          }`}
        >
          {schedule ? (
            <Draggable draggableId={schedule.id} index={0}>
              {(drag, dragSnap) => (
                <div ref={drag.innerRef} {...drag.draggableProps} {...drag.dragHandleProps}>
                  <ShiftCard
                    schedule={schedule}
                    isDragging={dragSnap.isDragging}
                    onRemove={onRemove}
                  />
                </div>
              )}
            </Draggable>
          ) : (
            <button
              ref={btnRef}
              onClick={handleOpen}
              className="w-full flex items-center justify-center min-h-[44px] text-slate-600 hover:text-blue-400 text-[11px] font-medium transition-colors"
              title={templates?.length ? 'Click to assign shift' : 'No shift templates — add in Settings'}
            >
              {isHoliday ? '🎉 PH' : (templates?.length ? '+' : '—')}
            </button>
          )}
          {provided.placeholder}
          {dropdown}
        </div>
      )}
    </Droppable>
  )
}
