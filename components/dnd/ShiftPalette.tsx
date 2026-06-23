'use client'

import { Draggable, Droppable } from '@hello-pangea/dnd'
import type { ShiftTemplate } from '@/lib/types'

interface Props {
  templates: ShiftTemplate[]
}

export const PALETTE_DROPPABLE_ID = '__palette__'

export default function ShiftPalette({ templates }: Props) {
  return (
    <div className="w-40 flex-shrink-0">
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 px-1">Shifts</p>
      <Droppable droppableId={PALETTE_DROPPABLE_ID} isDropDisabled>
        {provided => (
          <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
            {templates.map((t, index) => (
              <Draggable key={t.id} draggableId={`template|${t.id}`} index={index}>
                {(drag, snap) => (
                  <div
                    ref={drag.innerRef}
                    {...drag.draggableProps}
                    {...drag.dragHandleProps}
                    className={`rounded-lg px-3 py-2 text-xs font-medium cursor-grab active:cursor-grabbing transition-all ${
                      snap.isDragging ? 'shadow-xl scale-105 opacity-90' : 'hover:scale-[1.02]'
                    }`}
                    style={{
                      backgroundColor: `${t.color}22`,
                      borderLeft: `3px solid ${t.color}`,
                      color: t.color,
                    }}
                  >
                    <div className="font-semibold truncate">{t.name}</div>
                    <div className="text-[10px] opacity-70 mt-0.5">
                      {t.start_time.slice(0, 5)}–{t.end_time.slice(0, 5)}
                      {t.crosses_midnight ? '+' : ''}
                    </div>
                  </div>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </div>
  )
}
